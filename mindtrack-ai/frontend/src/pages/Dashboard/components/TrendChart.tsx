import { motion } from 'framer-motion';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from 'recharts';

const trendData = Array.from({ length: 30 }, (_, i) => {
  const base = 35 + Math.sin(i * 0.5) * 15;
  return {
    session: `S${i + 1}`,
    stress: Math.round(base + Math.random() * 20 - 10),
    anxiety: Math.round(base * 0.8 + Math.random() * 15 - 7),
    stability: Math.round(100 - base + Math.random() * 10),
  };
});

function TrendChart(): React.ReactElement {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
      className="glass-card p-6"
    >
      <div className="flex items-center justify-between mb-4">
        <h2 className="section-title">Stress Trend — Last 30 Sessions</h2>
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-accent-red" />
            <span className="text-text-secondary">Stress</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-accent-amber" />
            <span className="text-text-secondary">Anxiety</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-accent-green" />
            <span className="text-text-secondary">Stability</span>
          </div>
        </div>
      </div>

      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={trendData}>
            <defs>
              <linearGradient id="stressGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ff4f7b" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#ff4f7b" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="anxietyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ffb020" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#ffb020" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="stabilityGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00e5a0" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#00e5a0" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e2d45" />
            <XAxis
              dataKey="session"
              tick={{ fill: '#5a6478', fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: '#1e2d45' }}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fill: '#5a6478', fontSize: 10 }}
              tickLine={false}
              axisLine={{ stroke: '#1e2d45' }}
            />
            <Tooltip
              contentStyle={{
                background: '#0d1a2d',
                border: '1px solid #1e2d45',
                borderRadius: '12px',
                fontSize: '12px',
                color: '#e8edf5',
              }}
            />
            <Area
              type="monotone"
              dataKey="stress"
              stroke="#ff4f7b"
              fill="url(#stressGrad)"
              strokeWidth={2}
              dot={false}
            />
            <Area
              type="monotone"
              dataKey="anxiety"
              stroke="#ffb020"
              fill="url(#anxietyGrad)"
              strokeWidth={2}
              dot={false}
            />
            <Area
              type="monotone"
              dataKey="stability"
              stroke="#00e5a0"
              fill="url(#stabilityGrad)"
              strokeWidth={2}
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </motion.div>
  );
}

export default TrendChart;
