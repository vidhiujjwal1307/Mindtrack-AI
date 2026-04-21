import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  User,
  Bell,
  Shield,
  Palette,
  Database,
  Save,
  Eye,
  EyeOff,
  Lock,
} from 'lucide-react';
import useAuthStore from '../../store/authStore';
import toast from 'react-hot-toast';
import api from '../../api/client';

function Settings(): React.ReactElement {
  const user = useAuthStore((s) => s.user);
  const [activeTab, setActiveTab] = useState('profile');

  const [profile, setProfile] = useState({
    name: user?.name || '',
    email: user?.email || '',
    institution: user?.institution || '',
  });

  const [passwords, setPasswords] = useState({
    current: '',
    newPassword: '',
    confirm: '',
  });
  const [showPasswords, setShowPasswords] = useState(false);

  const [notifications, setNotifications] = useState({
    emailAlerts: true,
    highRiskAlerts: true,
    weeklyReports: false,
    sessionReminders: true,
  });

  const [appearance, setAppearance] = useState({
    theme: 'dark',
    fontSize: 'medium',
    animations: true,
  });

  const handleSaveProfile = async (): Promise<void> => {
    try {
      await api.put('/users/me', profile);
      toast.success('Profile updated');
    } catch {
      toast.error('Failed to update profile');
    }
  };

  const handleChangePassword = async (): Promise<void> => {
    if (passwords.newPassword !== passwords.confirm) {
      toast.error('Passwords do not match');
      return;
    }
    if (passwords.newPassword.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    try {
      await api.put('/users/me/password', {
        current_password: passwords.current,
        new_password: passwords.newPassword,
      });
      toast.success('Password changed');
      setPasswords({ current: '', newPassword: '', confirm: '' });
    } catch {
      toast.error('Failed to change password');
    }
  };

  const tabs = [
    { key: 'profile', label: 'Profile', icon: User },
    { key: 'security', label: 'Security', icon: Shield },
    { key: 'notifications', label: 'Notifications', icon: Bell },
    { key: 'appearance', label: 'Appearance', icon: Palette },
  ];

  return (
    <div className="page-container">
      <div className="mb-6">
        <h1 className="page-title">Settings</h1>
        <p className="text-text-secondary text-sm mt-1">Manage your account and preferences</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar */}
        <div className="glass-card p-3 h-fit">
          <nav className="space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    activeTab === tab.key
                      ? 'bg-accent-green/10 text-accent-green'
                      : 'text-text-secondary hover:text-text-primary hover:bg-bg-hover'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Content */}
        <div className="lg:col-span-3">
          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-6">
              <h2 className="section-title mb-5">Profile Information</h2>
              <div className="space-y-4 max-w-lg">
                <div>
                  <label className="label-text">Full Name</label>
                  <input
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Email</label>
                  <input
                    value={profile.email}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    className="input-field"
                    disabled
                  />
                  <p className="text-xs text-text-muted mt-1">Email cannot be changed</p>
                </div>
                <div>
                  <label className="label-text">Institution</label>
                  <input
                    value={profile.institution}
                    onChange={(e) => setProfile({ ...profile, institution: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div className="pt-2">
                  <div className="flex items-center gap-3 text-sm text-text-secondary">
                    <span>Role: <span className="badge-violet">{user?.role || 'Researcher'}</span></span>
                    <span>Joined: <span className="text-text-muted font-mono">{user?.created_at?.split('T')[0] || '2026-01-01'}</span></span>
                  </div>
                </div>
                <button onClick={handleSaveProfile} className="btn-primary">
                  <Save className="w-4 h-4" /> Save Changes
                </button>
              </div>
            </motion.div>
          )}

          {/* Security Tab */}
          {activeTab === 'security' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-6">
              <h2 className="section-title mb-5">Change Password</h2>
              <div className="space-y-4 max-w-lg">
                <div>
                  <label className="label-text">Current Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      value={passwords.current}
                      onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                      className="input-field pl-11"
                    />
                  </div>
                </div>
                <div>
                  <label className="label-text">New Password</label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={passwords.newPassword}
                    onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Confirm New Password</label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={passwords.confirm}
                    onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                    className="input-field"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowPasswords(!showPasswords)}
                  className="text-xs text-text-secondary hover:text-text-primary flex items-center gap-1"
                >
                  {showPasswords ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  {showPasswords ? 'Hide' : 'Show'} passwords
                </button>
                <button onClick={handleChangePassword} className="btn-primary">
                  <Shield className="w-4 h-4" /> Update Password
                </button>
              </div>
            </motion.div>
          )}

          {/* Notifications Tab */}
          {activeTab === 'notifications' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-6">
              <h2 className="section-title mb-5">Notification Preferences</h2>
              <div className="space-y-4 max-w-lg">
                {[
                  { key: 'emailAlerts' as const, label: 'Email Alerts', desc: 'Receive email notifications for important events' },
                  { key: 'highRiskAlerts' as const, label: 'High Risk Alerts', desc: 'Get notified when a session detects high risk' },
                  { key: 'weeklyReports' as const, label: 'Weekly Reports', desc: 'Receive weekly summary reports via email' },
                  { key: 'sessionReminders' as const, label: 'Session Reminders', desc: 'Reminders for scheduled sessions' },
                ].map((item) => (
                  <div key={item.key} className="flex items-center justify-between p-4 rounded-xl bg-bg-secondary border border-border">
                    <div>
                      <p className="text-sm font-medium text-text-primary">{item.label}</p>
                      <p className="text-xs text-text-muted">{item.desc}</p>
                    </div>
                    <button
                      onClick={() => setNotifications({ ...notifications, [item.key]: !notifications[item.key] })}
                      className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                        notifications[item.key] ? 'bg-accent-green' : 'bg-bg-hover'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                          notifications[item.key] ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Appearance Tab */}
          {activeTab === 'appearance' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass-card p-6">
              <h2 className="section-title mb-5">Appearance</h2>
              <div className="space-y-5 max-w-lg">
                <div>
                  <label className="label-text">Theme</label>
                  <div className="flex gap-3">
                    {['dark', 'light', 'system'].map((t) => (
                      <button
                        key={t}
                        onClick={() => setAppearance({ ...appearance, theme: t })}
                        className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all ${
                          appearance.theme === t
                            ? 'bg-accent-green/10 text-accent-green border border-accent-green/30'
                            : 'bg-bg-secondary text-text-secondary border border-border hover:border-border-active'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-text-muted mt-1">Currently optimized for dark theme</p>
                </div>
                <div>
                  <label className="label-text">Font Size</label>
                  <select
                    value={appearance.fontSize}
                    onChange={(e) => setAppearance({ ...appearance, fontSize: e.target.value })}
                    className="input-field w-48"
                  >
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                  </select>
                </div>
                <div className="flex items-center justify-between p-4 rounded-xl bg-bg-secondary border border-border">
                  <div>
                    <p className="text-sm font-medium text-text-primary">Animations</p>
                    <p className="text-xs text-text-muted">Enable page transitions and micro-animations</p>
                  </div>
                  <button
                    onClick={() => setAppearance({ ...appearance, animations: !appearance.animations })}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                      appearance.animations ? 'bg-accent-green' : 'bg-bg-hover'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        appearance.animations ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Settings;
