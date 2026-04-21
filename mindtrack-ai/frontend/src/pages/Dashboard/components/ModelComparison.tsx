import { motion } from 'framer-motion';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
} from 'recharts';

const modelData = [
  { name: 'ViT+CNN+Mamba', f1: 79.5, color: '#00e5a0' },
  { name: 'ViT+Spec+Mamba', f1: 76.2, color: '#00d4ff' },
  { name: 'ViT+MFCC+S4', f1: 72.8, color: '#9d6fff' },
  { name: 'ResNet+CNN+LSTM', f1: 68.4, color: '#ffb020' },
  { name: 'VGG+MFCC+GRU', f1: 63.1, color: '#ff7a45' },
  { name: 'CNN+MFCC+Trans', f1: 48.3, color: '#ff4f7b' },
];

const emotionPieData = [
  { name: 'Neutral', value: 35, fill: '#8a94a6' },
  { name: 'Happy', value: 20, fill: '#00e5a0' },
  { name: 'Tense', value: 18, fill: '#ffb020' },
  { name: 'Anxious', value: 12, fill: '#ff7a45' },
  { name: 'Sad', value: 8, fill: '#00d4ff' },
  { name: 'Fear', value: 4, fill: '#ff4f7b' },
  { name: 'Surprised', value: 3, fill: '#9d6fff' },
];

function ModelComparison(): React.ReactElement {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.35 }}
      className="glass-card p-6"
    >
      <h2 className="section-title mb-4">Model F1 Comparison & Emotion Distribution</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Bar Chart */}
        <div className="h-64">
          <p className="text-xs text-text-muted mb-2">Combined F1 Score by Architecture</p>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={modelData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2d45" horizontal={false} />
              <XAxis
                type="number"
                domain={[0, 100]}
                tick={{ fill: '#5a6478', fontSize: 10 }}
                tickLine={false}
              />
              <YAxis
                dataKey="name"
                type="category"
                tick={{ fill: '#8a94a6', fontSize: 9 }}
                tickLine={false}
                width={100}
              />
              <Tooltip
                contentStyle={{
                  background: '#0d1a2d',
                  border: '1px solid #1e2d45',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: '#e8edf5',
                }}
                formatter={(value: number) => [`${value}%`, 'F1 Score']}
              />
              <Bar dataKey="f1" radius={[0, 6, 6, 0]} barSize={16}>
                {modelData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Pie Chart */}
        <div className="h-64 flex flex-col items-center">
          <p className="text-xs text-text-muted mb-2 self-start">Emotion Frequency Distribution</p>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={emotionPieData}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={80}
                paddingAngle={3}
                dataKey="value"
                stroke="none"
              >
                {emotionPieData.map((entry, index) => (
                  <Cell key={`pie-${index}`} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  background: '#0d1a2d',
                  border: '1px solid #1e2d45',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: '#e8edf5',
                }}
                formatter={(value: number) => [`${value}%`, 'Frequency']}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-2">
            {emotionPieData.map((e) => (
              <div key={e.name} className="flex items-center gap-1 text-xs text-text-secondary">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: e.fill }} />
                {e.name}
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default ModelComparison;
