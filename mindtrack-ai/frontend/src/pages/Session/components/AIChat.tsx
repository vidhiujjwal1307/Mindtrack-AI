import { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  Stethoscope,
  MessageCircle,
  Send,
  Bot,
  User as UserIcon,
  Activity,
  AlertTriangle,
} from 'lucide-react';
import useSessionStore from '../../../store/sessionStore';
import type { AnalysisReading } from '../../../store/sessionStore';

interface AIChatProps {
  latestReading: AnalysisReading | null;
  isActive: boolean;
}

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  timestamp: number;
  type?: 'question' | 'answer-options' | 'result';
  options?: { label: string; value: number }[];
  questionIndex?: number;
}

const PHQ9_QUESTIONS = [
  'Little interest or pleasure in doing things',
  'Feeling down, depressed, or hopeless',
  'Trouble falling or staying asleep, or sleeping too much',
  'Feeling tired or having little energy',
  'Poor appetite or overeating',
  'Feeling bad about yourself — or that you are a failure',
  'Trouble concentrating on things, such as reading or watching TV',
  'Moving or speaking noticeably slowly or being fidgety/restless',
  'Thoughts that you would be better off dead, or of hurting yourself',
];

const GAD7_QUESTIONS = [
  'Feeling nervous, anxious, or on edge',
  'Not being able to stop or control worrying',
  'Worrying too much about different things',
  'Trouble relaxing',
  'Being so restless that it\'s hard to sit still',
  'Becoming easily annoyed or irritable',
  'Feeling afraid, as if something awful might happen',
];

const SELF_HARM_QUESTION = 'Do you have thoughts of self-harm or harming others?';

const ALL_QUESTIONS = [...PHQ9_QUESTIONS, ...GAD7_QUESTIONS, SELF_HARM_QUESTION];

const ANSWER_OPTIONS = [
  { label: 'Not at all', value: 0 },
  { label: 'Several days', value: 1 },
  { label: 'More than half the days', value: 2 },
  { label: 'Nearly every day', value: 3 },
];

const COPING_STRATEGIES = [
  { trigger: ['stressed', 'stress'], response: '🧘 **Box Breathing**: Inhale 4s → Hold 4s → Exhale 4s → Hold 4s. Repeat 4 cycles.' },
  { trigger: ['anxious', 'anxiety', 'panic'], response: '🌱 **5-4-3-2-1 Grounding**: Name 5 things you see, 4 you touch, 3 you hear, 2 you smell, 1 you taste.' },
  { trigger: ['sad', 'depressed'], response: '💡 **Cognitive Reframing**: Write down the negative thought, then challenge it with evidence against it.' },
  { trigger: ['tired', 'exhausted'], response: '🧠 **Progressive Muscle Relaxation**: Tense each muscle group for 5s, then release. Start from toes to head.' },
  { trigger: ['help', 'crisis'], response: '🆘 If you are in crisis, please contact: **988 Suicide & Crisis Lifeline** (call or text 988) or **Crisis Text Line** (text HOME to 741741).' },
];

function AIChat({ latestReading, isActive }: AIChatProps): React.ReactElement {
  const chatMode = useSessionStore((s) => s.chatMode);
  const setChatMode = useSessionStore((s) => s.setChatMode);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [consultAnswers, setConsultAnswers] = useState<number[]>([]);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [consultComplete, setConsultComplete] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastAutoMessageRef = useRef(0);

  const scrollToBottom = (): void => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => { scrollToBottom(); }, [messages]);

  // Mode 1: Live Analysis — auto-messages every ~16s
  useEffect(() => {
    if (chatMode !== 'live' || !isActive || !latestReading) return;

    const now = Date.now();
    if (now - lastAutoMessageRef.current < 16000) return;
    lastAutoMessageRef.current = now;

    const risk = latestReading.overall_risk;
    let message = '';

    if (risk < 30) {
      message = `✅ Your stress levels look stable at ${risk.toFixed(0)}%. Keep maintaining this calm state.`;
    } else if (risk < 50) {
      message = `📊 Moderate stress detected (${risk.toFixed(0)}%). Consider taking a short break or deep breathing.`;
    } else if (risk < 70) {
      message = `⚠️ Elevated stress at ${risk.toFixed(0)}%. I recommend the 5-4-3-2-1 grounding technique.`;
    } else {
      message = `🚨 High stress detected (${risk.toFixed(0)}%). Let's try box breathing: Inhale 4s → Hold 4s → Exhale 4s → Hold 4s.`;
    }

    addMessage('assistant', message);
  }, [chatMode, isActive, latestReading]);

  // Mode 2: Consult — start with first question
  useEffect(() => {
    if (chatMode === 'consult' && messages.length === 0) {
      startConsultation();
    }
  }, [chatMode]);

  const startConsultation = (): void => {
    setConsultAnswers([]);
    setCurrentQuestionIdx(0);
    setConsultComplete(false);
    setMessages([
      {
        id: genId(),
        role: 'assistant',
        content: '👩‍⚕️ Welcome to the clinical assessment. I\'ll ask you 17 standardized questions (PHQ-9 + GAD-7) to screen for depression and anxiety. Please answer honestly.',
        timestamp: Date.now(),
      },
    ]);
    setTimeout(() => askQuestion(0), 800);
  };

  const askQuestion = (idx: number): void => {
    if (idx >= ALL_QUESTIONS.length) {
      finishConsultation();
      return;
    }
    const section = idx < 9 ? 'PHQ-9' : idx < 16 ? 'GAD-7' : 'Safety';
    addMessage('assistant', `**[${section}] Question ${idx + 1}/17:**\n\n${ALL_QUESTIONS[idx]}`, 'question');
    addMessage('assistant', '', 'answer-options', ANSWER_OPTIONS, idx);
  };

  const handleConsultAnswer = (questionIdx: number, value: number): void => {
    const newAnswers = [...consultAnswers];
    newAnswers[questionIdx] = value;
    setConsultAnswers(newAnswers);

    const label = ANSWER_OPTIONS.find((o) => o.value === value)?.label || '';
    addMessage('user', label);

    // Check self-harm question
    if (questionIdx === 16 && value > 0) {
      addMessage(
        'assistant',
        '🚨 **Important**: Please reach out for support:\n\n' +
        '• **988 Suicide & Crisis Lifeline**: Call or text **988**\n' +
        '• **Crisis Text Line**: Text **HOME** to **741741**\n' +
        '• **Emergency**: Call **911**\n\n' +
        'You are not alone. Help is available 24/7.'
      );
    }

    const nextIdx = questionIdx + 1;
    setCurrentQuestionIdx(nextIdx);
    setTimeout(() => askQuestion(nextIdx), 600);
  };

  const finishConsultation = (): void => {
    setConsultComplete(true);
    const phq9Score = consultAnswers.slice(0, 9).reduce((a, b) => a + (b || 0), 0);
    const gad7Score = consultAnswers.slice(9, 16).reduce((a, b) => a + (b || 0), 0);

    const phq9Level = phq9Score <= 4 ? 'Minimal' : phq9Score <= 9 ? 'Mild' : phq9Score <= 14 ? 'Moderate' : phq9Score <= 19 ? 'Moderately Severe' : 'Severe';
    const gad7Level = gad7Score <= 4 ? 'Minimal' : gad7Score <= 9 ? 'Mild' : gad7Score <= 14 ? 'Moderate' : 'Severe';

    addMessage(
      'assistant',
      `📋 **Assessment Results:**\n\n` +
      `**PHQ-9 Depression Score: ${phq9Score}/27** — ${phq9Level}\n` +
      `**GAD-7 Anxiety Score: ${gad7Score}/21** — ${gad7Level}\n\n` +
      `**Recommendations:**\n` +
      (phq9Score <= 9 && gad7Score <= 9
        ? '• Continue self-monitoring\n• Maintain healthy coping strategies\n• Regular exercise and sleep hygiene'
        : phq9Score <= 14 || gad7Score <= 14
          ? '• Consider speaking with a mental health professional\n• Practice daily relaxation exercises\n• Monitor symptoms over the next 2 weeks'
          : '• Strongly recommended: consult a mental health professional\n• Consider therapy (CBT recommended)\n• Discuss medication options with your doctor'),
      'result'
    );
  };

  const addMessage = (
    role: 'assistant' | 'user',
    content: string,
    type?: string,
    options?: { label: string; value: number }[],
    questionIndex?: number
  ): void => {
    setMessages((prev) => [
      ...prev,
      {
        id: genId(),
        role,
        content,
        timestamp: Date.now(),
        type: type as ChatMessage['type'],
        options,
        questionIndex,
      },
    ]);
  };

  // Mode 3: Free Chat
  const handleSend = (): void => {
    if (!input.trim()) return;
    const userMsg = input.trim();
    addMessage('user', userMsg);
    setInput('');

    // Check for keywords and respond
    const lower = userMsg.toLowerCase();
    let response = '';

    for (const strategy of COPING_STRATEGIES) {
      if (strategy.trigger.some((t) => lower.includes(t))) {
        response = strategy.response;
        break;
      }
    }

    if (!response) {
      if (chatMode === 'live') {
        response = `I'm monitoring your session. Your current stress is at ${latestReading?.stress.toFixed(0) ?? '—'}%. ${
          latestReading && latestReading.stress > 50
            ? 'I notice elevated stress. Would you like to try a relaxation technique?'
            : 'Things are looking stable. Keep it up!'
        }`;
      } else {
        // Free chat AI therapist
        const responses = [
          'I hear you. Can you tell me more about what you\'re experiencing right now?',
          'Thank you for sharing. How long have you been feeling this way?',
          'That sounds challenging. What coping strategies have you tried before?',
          'It\'s important that you\'re recognizing these feelings. Self-awareness is the first step.',
          'Would you like to try a brief mindfulness exercise together?',
          'Remember, these feelings are temporary. Let\'s work through this together.',
        ];
        response = responses[Math.floor(Math.random() * responses.length)];
      }
    }

    setTimeout(() => addMessage('assistant', response), 500);
  };

  const modes = [
    { key: 'live' as const, label: 'Live', icon: Activity },
    { key: 'consult' as const, label: 'Consult', icon: Stethoscope },
    { key: 'free' as const, label: 'Free Chat', icon: MessageCircle },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card flex flex-col h-[600px] xl:h-full"
    >
      {/* Mode Tabs */}
      <div className="flex border-b border-border">
        {modes.map((mode) => {
          const Icon = mode.icon;
          return (
            <button
              key={mode.key}
              onClick={() => {
                setChatMode(mode.key);
                if (mode.key === 'consult') startConsultation();
                else setMessages([]);
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-sm font-medium transition-colors ${
                chatMode === mode.key
                  ? 'text-accent-green border-b-2 border-accent-green bg-accent-green/5'
                  : 'text-text-secondary hover:text-text-primary hover:bg-bg-hover'
              }`}
            >
              <Icon className="w-4 h-4" />
              {mode.label}
            </button>
          );
        })}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <AnimatePresence>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.type === 'answer-options' && msg.options ? (
                <div className="flex flex-wrap gap-2 max-w-[90%]">
                  {msg.options.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() =>
                        msg.questionIndex !== undefined &&
                        handleConsultAnswer(msg.questionIndex, opt.value)
                      }
                      disabled={
                        msg.questionIndex !== undefined &&
                        consultAnswers[msg.questionIndex] !== undefined
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        msg.questionIndex !== undefined &&
                        consultAnswers[msg.questionIndex] === opt.value
                          ? 'bg-accent-green/20 text-accent-green border border-accent-green/30'
                          : msg.questionIndex !== undefined &&
                              consultAnswers[msg.questionIndex] !== undefined
                            ? 'bg-bg-secondary/50 text-text-muted border border-border/50 cursor-not-allowed'
                            : 'bg-bg-secondary text-text-secondary border border-border hover:border-accent-green/30 hover:text-accent-green cursor-pointer'
                      }`}
                    >
                      <span className="font-mono mr-1">{opt.value}</span> {opt.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div
                  className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-accent-green/15 text-text-primary rounded-br-md'
                      : msg.type === 'result'
                        ? 'bg-accent-cyan/10 border border-accent-cyan/20 text-text-primary rounded-bl-md'
                        : 'bg-bg-tertiary text-text-primary rounded-bl-md'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    {msg.role === 'assistant' ? (
                      <Bot className="w-3.5 h-3.5 text-accent-cyan" />
                    ) : (
                      <UserIcon className="w-3.5 h-3.5 text-accent-green" />
                    )}
                    <span className="text-xs text-text-muted">
                      {msg.role === 'assistant' ? 'MindTrack AI' : 'You'}
                    </span>
                  </div>
                  <div className="whitespace-pre-wrap">{msg.content}</div>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      {chatMode !== 'consult' && (
        <div className="p-4 border-t border-border">
          <div className="flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder={
                chatMode === 'live'
                  ? 'Type about how you feel...'
                  : 'Tell me what\'s on your mind...'
              }
              className="input-field text-sm py-2.5"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              className="btn-primary py-2.5 px-4"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Consult Progress */}
      {chatMode === 'consult' && !consultComplete && (
        <div className="p-3 border-t border-border">
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <span>Progress:</span>
            <div className="flex-1 h-1.5 bg-bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-accent-green rounded-full transition-all"
                style={{ width: `${(currentQuestionIdx / 17) * 100}%` }}
              />
            </div>
            <span className="font-mono">{currentQuestionIdx}/17</span>
          </div>
        </div>
      )}
    </motion.div>
  );
}

function genId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export default AIChat;
