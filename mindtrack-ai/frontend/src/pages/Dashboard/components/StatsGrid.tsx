import { motion } from 'framer-motion';
import { Activity, Users, AlertTriangle, Brain, TrendingUp, Clock } from 'lucide-react';

interface StatItem {
  label: string;
  value: string;
  change: string;
  changeType: 'positive' | 'negative' | 'neutral';
  icon: React.ReactNode;
  color: string;
}

const stats: StatItem[] = [
  {
    label: 'Total Sessions',
    value: '247',
    change: '+12 this week',
    changeType: 'positive',
    icon: <Activity className="w-5 h-5" />,
    color: 'from-accent-green/20 to-accent-green/5',
  },
  {
    label: 'Avg Risk Score',
    value: '34.2%',
    change: '-5.3% from last month',
    changeType: 'positive',
    icon: <TrendingUp className="w-5 h-5" />,
    color: 'from-accent-cyan/20 to-accent-cyan/5',
  },
  {
    label: 'High Risk Sessions',
    value: '18',
    change: '+2 this week',
    changeType: 'negative',
    icon: <AlertTriangle className="w-5 h-5" />,
    color: 'from-accent-red/20 to-accent-red/5',
  },
  {
    label: 'Model Accuracy',
    value: '79.5%',
    change: 'ViT + CNN + Mamba',
    changeType: 'neutral',
    icon: <Brain className="w-5 h-5" />,
    color: 'from-accent-violet/20 to-accent-violet/5',
  },
  {
    label: 'Active Users',
    value: '52',
    change: '+8 this month',
    changeType: 'positive',
    icon: <Users className="w-5 h-5" />,
    color: 'from-accent-amber/20 to-accent-amber/5',
  },
  {
    label: 'Avg Duration',
    value: '14:32',
    change: 'Per session',
    changeType: 'neutral',
    icon: <Clock className="w-5 h-5" />,
    color: 'from-accent-orange/20 to-accent-orange/5',
  },
];

function StatsGrid(): React.ReactElement {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {stats.map((stat, index) => (
        <motion.div
          key={stat.label}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.05 }}
          className="glass-card-hover p-5"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-text-secondary text-sm font-medium">{stat.label}</p>
              <p className="stat-value mt-1.5 text-text-primary">{stat.value}</p>
              <p
                className={`text-xs mt-1.5 ${
                  stat.changeType === 'positive'
                    ? 'text-accent-green'
                    : stat.changeType === 'negative'
                      ? 'text-accent-red'
                      : 'text-text-muted'
                }`}
              >
                {stat.change}
              </p>
            </div>
            <div
              className={`w-10 h-10 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center text-text-primary`}
            >
              {stat.icon}
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

export default StatsGrid;
