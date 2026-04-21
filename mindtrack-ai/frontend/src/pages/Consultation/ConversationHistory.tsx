import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  History, Search, Calendar, Filter, Download,
  ChevronRight, MessageCircle, ClipboardCheck, AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';
import { format } from 'date-fns';

interface ConsultationSummary {
  id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  model_rank: number;
  mode: string;
  status: string;
  final_risk_score: number | null;
  message_count: number;
  assessment_completed: boolean;
  phq9_score: number | null;
  gad7_score: number | null;
}

interface ConsultationDetail {
  consultation_id: string;
  mode: string;
  status: string;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  model_rank: number;
  final_risk_score: number | null;
  messages: Array<{
    id: string;
    sender: string;
    message_text: string;
    timestamp: string;
    stress_at_message: number | null;
    anxiety_at_message: number | null;
  }>;
  assessment_result: {
    phq9_score: number;
    gad7_score: number;
    phq9_level: string;
    gad7_level: string;
    recommendations: string[];
  } | null;
}

function getRiskColor(risk: number | null): string {
  if (risk === null) return 'text-text-muted';
  if (risk < 40) return 'text-accent-green';
  if (risk < 70) return 'text-accent-amber';
  return 'text-accent-red';
}

function getRiskBadge(risk: number | null): string {
  if (risk === null) return 'badge-cyan';
  if (risk < 40) return 'badge-green';
  if (risk < 70) return 'badge-amber';
  return 'badge-red';
}

function formatDuration(seconds: number | null): string {
  if (!seconds) return '—';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

function ConversationHistory(): React.ReactElement {
  const navigate = useNavigate();
  const [consultations, setConsultations] = useState<ConsultationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRisk, setFilterRisk] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConsultationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Fetch consultations
  useEffect(() => {
    const fetchConsultations = async (): Promise<void> => {
      try {
        const { data } = await api.get('/consultation/all');
        setConsultations(data.consultations || []);
      } catch {
        toast.error('Failed to load consultation history');
      } finally {
        setLoading(false);
      }
    };
    fetchConsultations();
  }, []);

  // Fetch detail
  const openDetail = async (id: string): Promise<void> => {
    setSelectedId(id);
    setDetailLoading(true);
    try {
      const { data } = await api.get(`/consultation/${id}/history`);
      setDetail(data);
    } catch {
      toast.error('Failed to load conversation');
    } finally {
      setDetailLoading(false);
    }
  };

  // Export PDF
  const exportPDF = async (): Promise<void> => {
    if (!detail) return;
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF();
      let y = 20;

      doc.setFontSize(16);
      doc.text('MindTrack AI — Consultation Report', 14, y);
      y += 10;

      doc.setFontSize(10);
      doc.text(`Date: ${detail.started_at ? format(new Date(detail.started_at), 'PPpp') : '—'}`, 14, y);
      y += 6;
      doc.text(`Duration: ${formatDuration(detail.duration_seconds)}`, 14, y);
      y += 6;
      doc.text(`Mode: ${detail.mode}`, 14, y);
      y += 6;
      doc.text(`Risk Score: ${detail.final_risk_score?.toFixed(1) || '—'}`, 14, y);
      y += 10;

      if (detail.assessment_result) {
        doc.setFontSize(12);
        doc.text('Assessment Results', 14, y);
        y += 7;
        doc.setFontSize(10);
        doc.text(`PHQ-9: ${detail.assessment_result.phq9_score}/27 (${detail.assessment_result.phq9_level})`, 14, y);
        y += 6;
        doc.text(`GAD-7: ${detail.assessment_result.gad7_score}/21 (${detail.assessment_result.gad7_level})`, 14, y);
        y += 10;
      }

      doc.setFontSize(12);
      doc.text('Conversation', 14, y);
      y += 7;
      doc.setFontSize(9);

      for (const msg of detail.messages) {
        if (y > 270) {
          doc.addPage();
          y = 20;
        }
        const sender = msg.sender === 'ai' ? 'AI' : 'Patient';
        const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const lines = doc.splitTextToSize(`[${time}] ${sender}: ${msg.message_text}`, 180);
        doc.text(lines, 14, y);
        y += lines.length * 5 + 3;
      }

      doc.save(`consultation-${detail.consultation_id}.pdf`);
      toast.success('PDF exported');
    } catch {
      toast.error('PDF export failed');
    }
  };

  // Filter logic
  const filtered = consultations.filter((c) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const dateStr = c.started_at ? format(new Date(c.started_at), 'PPpp').toLowerCase() : '';
      if (!dateStr.includes(q) && !c.mode.includes(q) && !c.status.includes(q)) return false;
    }
    if (filterRisk === 'low' && (c.final_risk_score === null || c.final_risk_score >= 40)) return false;
    if (filterRisk === 'moderate' && (c.final_risk_score === null || c.final_risk_score < 40 || c.final_risk_score >= 70)) return false;
    if (filterRisk === 'high' && (c.final_risk_score === null || c.final_risk_score < 70)) return false;
    return true;
  });

  return (
    <div className="page-container pb-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="page-title">Conversation History</h1>
          <p className="text-text-secondary text-sm mt-1">
            Review past consultation sessions
          </p>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by date, mode..."
            className="input-field pl-10"
          />
        </div>
        <div className="flex gap-2">
          {['all', 'low', 'moderate', 'high'].map((r) => (
            <button
              key={r}
              onClick={() => setFilterRisk(r)}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                filterRisk === r
                  ? 'bg-accent-green/10 text-accent-green border border-accent-green/20'
                  : 'bg-bg-tertiary text-text-muted hover:text-text-secondary border border-border'
              }`}
            >
              {r.charAt(0).toUpperCase() + r.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* List */}
        <div className={`${selectedId ? 'xl:col-span-5' : 'xl:col-span-12'} space-y-2`}>
          {loading ? (
            <div className="glass-card p-8 text-center text-text-muted">Loading...</div>
          ) : filtered.length === 0 ? (
            <div className="glass-card p-8 text-center">
              <History className="w-12 h-12 mx-auto mb-3 text-text-muted opacity-30" />
              <p className="text-text-muted text-sm">No consultations found</p>
              <button
                onClick={() => navigate('/consultation')}
                className="btn-primary mt-4 text-sm"
              >
                Start Your First Consultation
              </button>
            </div>
          ) : (
            filtered.map((c) => (
              <motion.button
                key={c.id}
                onClick={() => openDetail(c.id)}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className={`w-full text-left glass-card p-4 transition-all hover:border-border-active ${
                  selectedId === c.id ? 'border-accent-green/30' : ''
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-text-muted" />
                    <span className="text-sm text-text-primary font-medium">
                      {c.started_at ? format(new Date(c.started_at), 'MMM d, yyyy  HH:mm') : '—'}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-text-muted" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className={`badge text-xs ${getRiskBadge(c.final_risk_score)}`}>
                    Risk: {c.final_risk_score?.toFixed(1) || '—'}
                  </span>
                  <span className="badge-cyan text-xs">{c.mode}</span>
                  <span className="badge text-xs bg-bg-tertiary border border-border text-text-secondary">
                    {c.message_count} msgs
                  </span>
                  <span className="badge text-xs bg-bg-tertiary border border-border text-text-secondary">
                    {formatDuration(c.duration_seconds)}
                  </span>
                  {c.assessment_completed && (
                    <>
                      <span className="badge-violet text-xs">PHQ-9: {c.phq9_score}</span>
                      <span className="badge-violet text-xs">GAD-7: {c.gad7_score}</span>
                    </>
                  )}
                  <span className={`badge text-xs ${c.status === 'completed' ? 'badge-green' : 'badge-amber'}`}>
                    {c.status}
                  </span>
                </div>
              </motion.button>
            ))
          )}
        </div>

        {/* Detail Panel */}
        {selectedId && (
          <div className="xl:col-span-7">
            <div className="glass-card flex flex-col" style={{ height: 'calc(100vh - 220px)' }}>
              {detailLoading ? (
                <div className="flex-1 flex items-center justify-center text-text-muted">Loading...</div>
              ) : detail ? (
                <>
                  <div className="flex items-center justify-between p-4 border-b border-border">
                    <div>
                      <h3 className="text-sm font-semibold text-text-primary">Conversation Replay</h3>
                      <p className="text-xs text-text-muted">
                        {detail.started_at ? format(new Date(detail.started_at), 'PPpp') : '—'}
                        {' · '}{formatDuration(detail.duration_seconds)}
                        {' · '}Mode: {detail.mode}
                      </p>
                    </div>
                    <button onClick={exportPDF} className="btn-secondary text-sm py-1.5 px-3">
                      <Download className="w-4 h-4" />
                      PDF
                    </button>
                  </div>

                  {/* Assessment Summary */}
                  {detail.assessment_result && (
                    <div className="p-4 border-b border-border bg-accent-violet/5">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-xs text-text-muted">PHQ-9 (Depression)</p>
                          <p className="font-mono text-lg font-bold text-accent-cyan">
                            {detail.assessment_result.phq9_score}/27
                          </p>
                          <p className="text-xs text-text-secondary">{detail.assessment_result.phq9_level}</p>
                        </div>
                        <div>
                          <p className="text-xs text-text-muted">GAD-7 (Anxiety)</p>
                          <p className="font-mono text-lg font-bold text-accent-violet">
                            {detail.assessment_result.gad7_score}/21
                          </p>
                          <p className="text-xs text-text-secondary">{detail.assessment_result.gad7_level}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Messages */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {detail.messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.sender === 'patient' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                            msg.sender === 'patient'
                              ? 'bg-accent-cyan/10 border border-accent-cyan/20'
                              : 'bg-accent-green/10 border border-accent-green/20'
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`text-xs font-semibold ${
                              msg.sender === 'patient' ? 'text-accent-cyan' : 'text-accent-green'
                            }`}>
                              {msg.sender === 'patient' ? 'Patient' : 'MindTrack AI'}
                            </span>
                            <span className="text-xs text-text-muted">
                              {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-sm whitespace-pre-wrap text-text-primary">{msg.message_text}</p>
                          {msg.stress_at_message !== null && msg.stress_at_message !== undefined && (
                            <div className="flex gap-3 mt-2 text-xs text-text-muted">
                              <span>Stress: {msg.stress_at_message.toFixed(1)}</span>
                              {msg.anxiety_at_message !== null && (
                                <span>Anxiety: {msg.anxiety_at_message?.toFixed(1)}</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-text-muted">
                  Select a consultation to view details
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ConversationHistory;
