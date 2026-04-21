import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play, Square, Clock, Wifi, WifiOff, Settings2, ChevronDown,
  Send, MessageCircle, ClipboardList, MessageSquare, AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import CameraFeed from '../Session/components/CameraFeed';
import WaveformVisual from '../Session/components/WaveformVisual';
import StressMeters from '../Session/components/StressMeters';
import RiskGauge from '../Session/components/RiskGauge';
import { useCamera } from '../../hooks/useCamera';
import { useMicrophone } from '../../hooks/useMicrophone';
import useConsultationStore from '../../store/consultationStore';
import type { ConsultationMessage, AssessmentQuestion, StressUpdate } from '../../store/consultationStore';
import { getAccessToken } from '../../api/client';
import api from '../../api/client';

const MODEL_OPTIONS = [
  { rank: 1, name: 'Gold Standard', detail: 'ViT + Raw Spec CNN + Mamba SSM', f1: 79.5 },
  { rank: 2, name: 'High Precision', detail: 'ViT + Raw Spec CNN + S4 SSM', f1: 79.1 },
  { rank: 3, name: 'Efficient Inference', detail: 'ConvNeXt + Raw Spec CNN + Mamba SSM', f1: 78.9 },
];

const ANSWER_OPTIONS = [
  { value: 0, label: 'Not at all', color: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20' },
  { value: 1, label: 'Several days', color: 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400 hover:bg-yellow-500/20' },
  { value: 2, label: 'More than half the days', color: 'bg-orange-500/10 border-orange-500/30 text-orange-400 hover:bg-orange-500/20' },
  { value: 3, label: 'Nearly every day', color: 'bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20' },
];

function ConsultationRoom(): React.ReactElement {
  const {
    consultationId, isActive, mode, messages, currentQuestion,
    assessmentProgress, stressUpdate, modelRank, duration, isConnected,
    alerts, phq9Score, gad7Score, assessmentComplete, phq9Level, gad7Level,
    startConsultation, stopConsultation, setMode, addMessage,
    setCurrentQuestion, setAssessmentProgress, setStressUpdate,
    setModelRank, setConnected, setAlerts, setAssessmentResult, updateDuration, reset,
  } = useConsultationStore();

  const { videoRef, stream, isReady: cameraReady, error: cameraError, isMirrored, toggleMirror, captureFrame } = useCamera();
  const { isReady: micReady, error: micError, getTimeDomainData, getFrequencyData } = useMicrophone(stream);

  const [inputText, setInputText] = useState('');
  const [showModelSelect, setShowModelSelect] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const frameIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Format duration
  const formattedDuration = `${String(Math.floor(duration / 60)).padStart(2, '0')}:${String(duration % 60).padStart(2, '0')}`;

  // Scroll to bottom of messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Duration timer
  useEffect(() => {
    if (isActive) {
      const interval = setInterval(updateDuration, 1000);
      return () => clearInterval(interval);
    }
  }, [isActive, updateDuration]);

  // WebSocket connection
  const connectWS = useCallback((consultId: string) => {
    const token = getAccessToken();
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const url = `${protocol}//${host}/api/consultation/ws/consultation/${consultId}${token ? `?token=${token}` : ''}`;

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
    };

    ws.onmessage = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data);

        // Handle stress update
        if (data.stress_update) {
          setStressUpdate(data.stress_update as StressUpdate);
        }

        // Handle alerts
        if (data.alerts && data.alerts.length > 0) {
          setAlerts(data.alerts);
        }

        switch (data.type) {
          case 'ai_message': {
            const msg: ConsultationMessage = {
              id: `ai-${Date.now()}`,
              sender: 'ai',
              message_text: data.ai_response,
              timestamp: new Date().toISOString(),
              stress_at_message: data.stress_update?.stress,
              anxiety_at_message: data.stress_update?.anxiety,
            };
            addMessage(msg);
            break;
          }
          case 'mode_switched': {
            if (data.question) {
              setCurrentQuestion(data.question as AssessmentQuestion);
            }
            break;
          }
          case 'assessment_next': {
            if (data.question) {
              setCurrentQuestion(data.question as AssessmentQuestion);
              setAssessmentProgress(data.progress || 0);
            }
            break;
          }
          case 'assessment_complete': {
            setAssessmentResult(
              data.phq9_score, data.phq9_level,
              data.gad7_score, data.gad7_level,
            );
            const reportMsg: ConsultationMessage = {
              id: `report-${Date.now()}`,
              sender: 'ai',
              message_text: data.report,
              timestamp: new Date().toISOString(),
            };
            addMessage(reportMsg);
            setCurrentQuestion(null);
            break;
          }
          case 'model_switched': {
            setModelRank(data.model_rank);
            toast.success(data.message);
            break;
          }
        }
      } catch {
        // ignore malformed
      }
    };

    ws.onclose = () => {
      setConnected(false);
    };

    ws.onerror = () => {
      setConnected(false);
    };
  }, [setConnected, setStressUpdate, setAlerts, addMessage, setCurrentQuestion, setAssessmentProgress, setAssessmentResult, setModelRank]);

  // Start consultation
  const handleStart = async (): Promise<void> => {
    try {
      const { data } = await api.post('/consultation/start', {
        mode: 'live',
        model_rank: modelRank,
      });
      startConsultation(data.consultation_id);
      connectWS(data.consultation_id);
    } catch (err) {
      toast.error('Failed to start consultation');
    }
  };

  // Stop consultation
  const handleStop = async (): Promise<void> => {
    if (consultationId) {
      try {
        await api.post(`/consultation/${consultationId}/end`);
      } catch {
        // ignore
      }
    }
    wsRef.current?.close();
    stopConsultation();
    toast.success('Consultation ended');
  };

  // Send message
  const handleSend = (): void => {
    if (!inputText.trim() || !wsRef.current) return;
    const text = inputText.trim();
    setInputText('');

    // Add patient message locally
    const patientMsg: ConsultationMessage = {
      id: `patient-${Date.now()}`,
      sender: 'patient',
      message_text: text,
      timestamp: new Date().toISOString(),
    };
    addMessage(patientMsg);

    // Send via WebSocket
    const frame = captureFrame();
    wsRef.current.send(JSON.stringify({
      type: 'message',
      text,
      frame: frame || undefined,
    }));
  };

  // Switch mode
  const handleModeSwitch = (newMode: 'live' | 'assessment' | 'free'): void => {
    setMode(newMode);
    wsRef.current?.send(JSON.stringify({
      type: 'switch_mode',
      mode: newMode,
    }));
  };

  // Send assessment answer
  const handleAssessmentAnswer = (value: number): void => {
    if (!currentQuestion) return;
    wsRef.current?.send(JSON.stringify({
      type: 'assessment_answer',
      answer: value,
      question_index: currentQuestion.index,
    }));
    // Add answer locally
    addMessage({
      id: `answer-${Date.now()}`,
      sender: 'patient',
      message_text: `${ANSWER_OPTIONS[value]?.label || 'N/A'}`,
      timestamp: new Date().toISOString(),
      assessment_q_index: currentQuestion.index,
      assessment_answer: value,
    });
  };

  // Switch model
  const handleModelSwitch = (rank: number): void => {
    setShowModelSelect(false);
    wsRef.current?.send(JSON.stringify({
      type: 'switch_model',
      model_rank: rank,
    }));
  };

  // Convert stressUpdate to reading-like format for reuse of existing components
  const latestReading = stressUpdate ? {
    timestamp: Date.now(),
    stress: stressUpdate.stress,
    anxiety: stressUpdate.anxiety,
    stability: stressUpdate.stability,
    depression_risk: stressUpdate.depression_risk,
    overall_risk: stressUpdate.overall_risk,
    emotions: stressUpdate.emotions as { neutral: number; happy: number; tense: number; anxious: number; sad: number; fear: number; surprised: number },
    voice_freq: stressUpdate.voice_freq,
    voice_amplitude: stressUpdate.voice_amplitude,
    micro_expression_pct: stressUpdate.micro_expression_pct,
    confidence: stressUpdate.confidence,
    model_rank: modelRank,
    alerts: alerts,
  } : null;

  return (
    <div className="page-container pb-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="page-title">Patient Consultation</h1>
          <p className="text-text-secondary text-sm mt-1">
            One-on-one AI-assisted clinical session
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Model Selector */}
          <div className="relative">
            <button
              onClick={() => setShowModelSelect(!showModelSelect)}
              className="btn-secondary text-sm py-2 px-4"
            >
              <Settings2 className="w-4 h-4" />
              Rank #{modelRank}
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {showModelSelect && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="absolute right-0 top-full mt-2 w-80 glass-card p-2 z-50 shadow-xl"
              >
                {MODEL_OPTIONS.map((m) => (
                  <button
                    key={m.rank}
                    onClick={() => handleModelSwitch(m.rank)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors ${
                      modelRank === m.rank
                        ? 'bg-accent-green/10 text-accent-green'
                        : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-medium">Rank #{m.rank} — {m.name}</span>
                      <span className="font-mono text-xs text-accent-cyan">F1: {m.f1}%</span>
                    </div>
                    <p className="text-xs text-text-muted mt-0.5">{m.detail}</p>
                  </button>
                ))}
              </motion.div>
            )}
          </div>

          {/* Status */}
          <div className="flex items-center gap-2 text-sm">
            {isConnected ? (
              <Wifi className="w-4 h-4 text-accent-green" />
            ) : (
              <WifiOff className="w-4 h-4 text-accent-red" />
            )}
            <span className="font-mono text-text-secondary">{formattedDuration}</span>
          </div>

          {/* Controls */}
          {!isActive ? (
            <button onClick={handleStart} className="btn-primary py-2 px-5">
              <Play className="w-4 h-4" /> Start
            </button>
          ) : (
            <button onClick={handleStop} className="btn-danger py-2 px-5">
              <Square className="w-4 h-4" /> End
            </button>
          )}
        </div>
      </div>

      {/* Two-Panel Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* LEFT PANEL — Live Analysis */}
        <div className="xl:col-span-5 space-y-4">
          <CameraFeed
            videoRef={videoRef}
            isReady={cameraReady}
            error={cameraError}
            isMirrored={isMirrored}
            toggleMirror={toggleMirror}
            latestReading={latestReading}
            modelRank={modelRank}
            isActive={isActive}
          />
          <div className="grid grid-cols-2 gap-4">
            <StressMeters latestReading={latestReading} />
            <RiskGauge latestReading={latestReading} />
          </div>
          <WaveformVisual
            getTimeDomainData={getTimeDomainData}
            getFrequencyData={getFrequencyData}
            isReady={micReady}
            error={micError}
            latestReading={latestReading}
          />
          {/* Vitals Grid */}
          <div className="glass-card p-4">
            <h3 className="text-sm font-semibold text-text-secondary mb-3">Vitals</h3>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Voice Freq', value: `${stressUpdate?.voice_freq?.toFixed(1) || '—'} Hz`, color: 'text-accent-cyan' },
                { label: 'Micro-Expr %', value: `${stressUpdate?.micro_expression_pct?.toFixed(1) || '—'}%`, color: 'text-accent-violet' },
                { label: 'Confidence', value: `${((stressUpdate?.confidence || 0) * 100).toFixed(1)}%`, color: 'text-accent-green' },
                { label: 'Voice Amp', value: `${stressUpdate?.voice_amplitude?.toFixed(3) || '—'}`, color: 'text-accent-amber' },
              ].map((v) => (
                <div key={v.label} className="bg-bg-secondary/50 rounded-lg p-2.5">
                  <p className="text-xs text-text-muted">{v.label}</p>
                  <p className={`font-mono text-sm font-semibold ${v.color}`}>{v.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT PANEL — Conversation */}
        <div className="xl:col-span-7">
          <div className="glass-card flex flex-col" style={{ height: 'calc(100vh - 140px)' }}>
            {/* Mode Tabs */}
            <div className="flex border-b border-border px-4 pt-3">
              {[
                { key: 'live' as const, label: 'Live Analysis', icon: MessageCircle },
                { key: 'assessment' as const, label: 'Assessment (PHQ-9 + GAD-7)', icon: ClipboardList },
                { key: 'free' as const, label: 'Free Conversation', icon: MessageSquare },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.key}
                    onClick={() => handleModeSwitch(tab.key)}
                    disabled={!isActive}
                    className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all ${
                      mode === tab.key
                        ? 'border-accent-green text-accent-green'
                        : 'border-transparent text-text-muted hover:text-text-secondary'
                    } disabled:opacity-50`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Assessment Progress Bar */}
            {mode === 'assessment' && currentQuestion && (
              <div className="px-4 pt-3">
                <div className="flex justify-between items-center text-xs text-text-muted mb-1">
                  <span>Progress</span>
                  <span>{assessmentProgress}/17</span>
                </div>
                <div className="w-full h-2 bg-bg-secondary rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-accent-green to-accent-cyan rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${(assessmentProgress / 17) * 100}%` }}
                    transition={{ duration: 0.3 }}
                  />
                </div>
              </div>
            )}

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {!isActive && messages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full text-text-muted">
                  <MessageCircle className="w-12 h-12 mb-3 opacity-30" />
                  <p className="text-sm">Start a consultation to begin the conversation</p>
                </div>
              )}

              <AnimatePresence>
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={`flex ${msg.sender === 'patient' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                        msg.sender === 'patient'
                          ? 'bg-accent-cyan/10 border border-accent-cyan/20 text-text-primary'
                          : 'bg-accent-green/10 border border-accent-green/20 text-text-primary'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-semibold ${
                          msg.sender === 'patient' ? 'text-accent-cyan' : 'text-accent-green'
                        }`}>
                          {msg.sender === 'patient' ? 'You' : 'MindTrack AI'}
                        </span>
                        <span className="text-xs text-text-muted">
                          {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-sm whitespace-pre-wrap">{msg.message_text}</p>
                      {msg.stress_at_message !== undefined && (
                        <div className="flex gap-3 mt-2 text-xs text-text-muted">
                          <span>Stress: {msg.stress_at_message?.toFixed(1)}</span>
                          <span>Anxiety: {msg.anxiety_at_message?.toFixed(1)}</span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* Assessment Question Card */}
              {mode === 'assessment' && currentQuestion && !assessmentComplete && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="glass-card p-4 border border-accent-violet/20"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="badge-violet text-xs">{currentQuestion.category}</span>
                    <span className="text-xs text-text-muted">Q{currentQuestion.index} of {currentQuestion.total}</span>
                  </div>
                  <p className="text-sm text-text-primary mb-4 font-medium">{currentQuestion.text}</p>

                  {/* Crisis warning for Q9 and Q17 */}
                  {(currentQuestion.index === 9 || currentQuestion.index === 17) && (
                    <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 mb-4">
                      <div className="flex items-center gap-2 text-red-400 text-xs mb-1">
                        <AlertTriangle className="w-4 h-4" />
                        <span className="font-semibold">Sensitive Question</span>
                      </div>
                      <p className="text-xs text-text-muted">
                        If you or someone you know is in crisis: National Suicide Prevention Lifeline: 988 |
                        Crisis Text Line: Text HOME to 741741
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    {ANSWER_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => handleAssessmentAnswer(opt.value)}
                        className={`px-3 py-2.5 rounded-xl border text-sm font-medium transition-all ${opt.color}`}
                      >
                        <span className="font-mono mr-1.5">{opt.value}</span>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Assessment Complete Banner */}
              {assessmentComplete && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="glass-card p-4 border border-accent-green/20"
                >
                  <h4 className="text-sm font-semibold text-accent-green mb-2">Assessment Complete</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-bg-secondary/50 rounded-lg p-3">
                      <p className="text-xs text-text-muted">PHQ-9 (Depression)</p>
                      <p className="font-mono text-lg font-bold text-accent-cyan">{phq9Score}/27</p>
                      <p className="text-xs text-text-secondary">{phq9Level}</p>
                    </div>
                    <div className="bg-bg-secondary/50 rounded-lg p-3">
                      <p className="text-xs text-text-muted">GAD-7 (Anxiety)</p>
                      <p className="font-mono text-lg font-bold text-accent-violet">{gad7Score}/21</p>
                      <p className="text-xs text-text-secondary">{gad7Level}</p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Alerts */}
              {alerts.length > 0 && (
                <div className="space-y-2">
                  {alerts.map((alert, i) => (
                    <motion.div
                      key={`alert-${i}`}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-start gap-2 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2"
                    >
                      <AlertTriangle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
                      <p className="text-xs text-red-300">{alert}</p>
                    </motion.div>
                  ))}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="border-t border-border p-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder={
                    !isActive
                      ? 'Start a consultation first...'
                      : mode === 'assessment'
                        ? 'Assessment in progress — answer above'
                        : 'Type your message...'
                  }
                  disabled={!isActive || (mode === 'assessment' && !assessmentComplete)}
                  className="input-field flex-1"
                />
                <button
                  onClick={handleSend}
                  disabled={!isActive || !inputText.trim()}
                  className="btn-primary py-3 px-4"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ConsultationRoom;
