import React, { useEffect, useState } from 'react';
import { Users, Key, Building2, User, Bell, Plus, Trash2, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function TeamManagementPage() {
  const { activeOrg, user } = useAuth();
  const [members, setMembers] = useState<any[]>([]);
  const [invites, setInvites] = useState<any[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('OPERATOR');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    if (!activeOrg) return;
    try {
      const res = await api.listMembers(activeOrg.id);
      setMembers(res.members || []);
      setInvites(res.invites || []);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  useEffect(() => {
    load();
  }, [activeOrg?.id]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg) return;
    setErr('');
    setMsg('');
    try {
      const res = await api.inviteMember(activeOrg.id, inviteEmail, inviteRole);
      setInviteEmail('');
      setMsg(`Invitation sent to ${res.invite.email}${res.devInviteToken ? ` (Dev Token: ${res.devInviteToken})` : ''}`);
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const handleRoleChange = async (userId: string, role: string) => {
    if (!activeOrg) return;
    setErr('');
    try {
      await api.updateMemberRole(activeOrg.id, userId, role);
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const handleRemove = async (userId: string) => {
    if (!activeOrg || !window.confirm('Remove this team member?')) return;
    setErr('');
    try {
      await api.removeMember(activeOrg.id, userId);
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const canManage = activeOrg?.role === 'OWNER' || activeOrg?.role === 'ADMIN';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Users size={22} /> Team Management
      </h1>
      {err && <div className="hf-badge hf-badge-danger" style={{ padding: '0.75rem', borderRadius: 8 }}>{err}</div>}
      {msg && <div className="hf-badge hf-badge-success" style={{ padding: '0.75rem', borderRadius: 8 }}>{msg}</div>}

      {canManage && (
        <div className="hf-card">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Invite Team Member</h2>
          <form onSubmit={handleInvite} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
            <div style={{ flex: '1 1 220px' }}>
              <label className="hf-label">Email</label>
              <input type="email" required className="hf-input" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
            </div>
            <div style={{ flex: '0 1 180px' }}>
              <label className="hf-label">Role</label>
              <select className="hf-select" value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
                <option value="ADMIN">ADMIN</option>
                <option value="MANAGER">MANAGER</option>
                <option value="OPERATOR">OPERATOR</option>
                <option value="VIEWER">VIEWER</option>
              </select>
            </div>
            <button type="submit" className="hf-btn hf-btn-primary">Send Invite</button>
          </form>
        </div>
      )}

      <div className="hf-card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Members ({members.length})</h2>
        <div className="hf-table-wrap">
          <table className="hf-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td>{m.user?.fullName || m.userId}</td>
                  <td>{m.user?.email || '—'}</td>
                  <td>
                    {canManage && m.userId !== user?.id ? (
                      <select className="hf-select" style={{ width: 'auto' }} value={m.role} onChange={(e) => handleRoleChange(m.userId, e.target.value)}>
                        <option value="OWNER">OWNER</option>
                        <option value="ADMIN">ADMIN</option>
                        <option value="MANAGER">MANAGER</option>
                        <option value="OPERATOR">OPERATOR</option>
                        <option value="VIEWER">VIEWER</option>
                      </select>
                    ) : (
                      <span className="hf-badge">{m.role}</span>
                    )}
                  </td>
                  <td>
                    {canManage && m.userId !== user?.id && (
                      <button onClick={() => handleRemove(m.userId)} className="hf-btn hf-btn-sm hf-btn-danger">
                        <Trash2 size={14} /> Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {invites.length > 0 && (
          <div style={{ marginTop: '1rem' }}>
            <h3 style={{ fontSize: '0.9rem', marginBottom: '0.5rem' }}>Pending Invites</h3>
            {invites.map((inv) => (
              <div key={inv.id} style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {inv.email} — {inv.role}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function OrganizationSettingsPage() {
  const { activeOrg, refreshSession } = useAuth();
  const [name, setName] = useState(activeOrg?.name || '');
  const [paypalMode, setPaypalMode] = useState<'SANDBOX' | 'LIVE'>(activeOrg?.paypalMode || 'SANDBOX');
  const [aiProvider, setAiProvider] = useState(activeOrg?.aiProvider || 'gemini');
  const [newOrgName, setNewOrgName] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (activeOrg) {
      setName(activeOrg.name);
      setPaypalMode(activeOrg.paypalMode);
      setAiProvider(activeOrg.aiProvider);
    }
  }, [activeOrg?.id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg) return;
    setMsg('');
    setErr('');
    try {
      await api.updateOrg(activeOrg.id, { name, paypalMode, aiProvider });
      await refreshSession();
      setMsg('Organization settings saved.');
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await api.createOrg(newOrgName);
      setNewOrgName('');
      await refreshSession();
      setMsg('New organization created.');
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Building2 size={22} /> Organization Settings
      </h1>
      {err && <div className="hf-badge hf-badge-danger" style={{ padding: '0.75rem', borderRadius: 8 }}>{err}</div>}
      {msg && <div className="hf-badge hf-badge-success" style={{ padding: '0.75rem', borderRadius: 8 }}>{msg}</div>}

      <div className="hf-grid hf-grid-2">
        <div className="hf-card">
          <h2 style={{ margin: '0 0 1rem', fontSize: '1.05rem' }}>Active Organization Configuration</h2>
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div>
              <label className="hf-label">Organization Name</label>
              <input className="hf-input" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="hf-label">PayPal Environment Mode</label>
              <select className="hf-select" value={paypalMode} onChange={(e) => setPaypalMode(e.target.value as 'SANDBOX' | 'LIVE')}>
                <option value="SANDBOX">Sandbox (Testing)</option>
                <option value="LIVE">Live (Production — requires server opt-in)</option>
              </select>
            </div>
            <div>
              <label className="hf-label">Default AI Arbiter Provider</label>
              <select className="hf-select" value={aiProvider} onChange={(e) => setAiProvider(e.target.value)}>
                <option value="gemini">Google Gemini</option>
                <option value="groq">Groq LPU</option>
                <option value="openai">OpenAI</option>
              </select>
            </div>
            <button type="submit" className="hf-btn hf-btn-primary">Save Settings</button>
          </form>
        </div>

        <div className="hf-card">
          <h2 style={{ margin: '0 0 1rem', fontSize: '1.05rem' }}>Create Additional Organization</h2>
          <form onSubmit={handleCreateOrg} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div>
              <label className="hf-label">New Organization Name</label>
              <input className="hf-input" required placeholder="e.g. EU Commerce Division" value={newOrgName} onChange={(e) => setNewOrgName(e.target.value)} />
            </div>
            <button type="submit" className="hf-btn">
              <Plus size={15} /> Create Organization
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function UserProfilePage() {
  const { user, refreshSession, logout } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await api.updateProfile({
        fullName,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      setCurrentPassword('');
      setNewPassword('');
      await refreshSession();
      setMsg('Profile updated.');
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: 560 }}>
      <h1 style={{ margin: 0, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <User size={22} /> User Profile
      </h1>
      {err && <div className="hf-badge hf-badge-danger" style={{ padding: '0.75rem', borderRadius: 8 }}>{err}</div>}
      {msg && <div className="hf-badge hf-badge-success" style={{ padding: '0.75rem', borderRadius: 8 }}>{msg}</div>}
      <div className="hf-card">
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div>
            <label className="hf-label">Email</label>
            <input className="hf-input" disabled value={user?.email || ''} />
          </div>
          <div>
            <label className="hf-label">Full Name</label>
            <input className="hf-input" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)' }} />
          <div>
            <label className="hf-label">Current Password (only to change password)</label>
            <input type="password" className="hf-input" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </div>
          <div>
            <label className="hf-label">New Password (min 8 chars)</label>
            <input type="password" className="hf-input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </div>
          <button type="submit" className="hf-btn hf-btn-primary">Update Profile</button>
        </form>
      </div>
      <div className="hf-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <div style={{ fontWeight: 600 }}>Session</div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>Sign out of your Holdfast account on this device.</div>
        </div>
        <button type="button" onClick={() => logout()} className="hf-btn hf-btn-danger">
          Sign out
        </button>
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const { activeOrg } = useAuth();
  const [items, setItems] = useState<any[]>([]);

  const load = async () => {
    if (!activeOrg) return;
    const res = await api.listNotifications(activeOrg.id).catch(() => ({ notifications: [] }));
    setItems(res.notifications || []);
  };

  useEffect(() => {
    load();
  }, [activeOrg?.id]);

  const markRead = async (id: string) => {
    if (!activeOrg) return;
    await api.markNotificationRead(activeOrg.id, id);
    await load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Bell size={22} /> Notifications
      </h1>
      <div className="hf-card">
        {items.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>No notifications yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {items.map((n) => (
              <div key={n.id} style={{ padding: '0.85rem', borderRadius: 8, background: 'var(--bg-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{n.title}</div>
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>{n.message}</div>
                </div>
                {!n.readAt && (
                  <button onClick={() => markRead(n.id)} className="hf-btn hf-btn-sm">
                    <Check size={14} /> Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function DeveloperCenterPage() {
  const { activeOrg } = useAuth();
  const [keys, setKeys] = useState<any[]>([]);
  const [name, setName] = useState('MCP Agent Key');
  const [role, setRole] = useState('OPERATOR');
  const [createdRawKey, setCreatedRawKey] = useState('');
  const [err, setErr] = useState('');

  const loadKeys = async () => {
    if (!activeOrg) return;
    try {
      const res = await api.listApiKeys(activeOrg.id);
      setKeys(res.apiKeys || []);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  useEffect(() => {
    loadKeys();
  }, [activeOrg?.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg) return;
    setErr('');
    try {
      const res = await api.createApiKey(activeOrg.id, name, role);
      setCreatedRawKey(res.rawKey);
      await loadKeys();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const handleRevoke = async (keyId: string) => {
    if (!activeOrg) return;
    await api.revokeApiKey(activeOrg.id, keyId);
    await loadKeys();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Key size={22} /> Developer Center & MCP Integration
      </h1>
      {err && <div className="hf-badge hf-badge-danger" style={{ padding: '0.75rem', borderRadius: 8 }}>{err}</div>}
      {createdRawKey && (
        <div className="hf-card" style={{ borderColor: 'var(--success)', background: 'var(--success-soft)' }}>
          <strong>Copy your new API key now (shown once):</strong>
          <pre style={{ margin: '0.5rem 0 0', overflowX: 'auto' }}>{createdRawKey}</pre>
        </div>
      )}

      <div className="hf-card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Create Organization API Key</h2>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 200px' }}>
            <label className="hf-label">Key Name</label>
            <input className="hf-input" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div style={{ flex: '0 1 160px' }}>
            <label className="hf-label">Role</label>
            <select className="hf-select" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="OPERATOR">OPERATOR</option>
              <option value="MANAGER">MANAGER</option>
              <option value="ADMIN">ADMIN</option>
              <option value="VIEWER">VIEWER</option>
            </select>
          </div>
          <button type="submit" className="hf-btn hf-btn-primary">Generate Key</button>
        </form>
      </div>

      <div className="hf-card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.05rem' }}>Active API Keys</h2>
        <div className="hf-table-wrap">
          <table className="hf-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Prefix</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => (
                <tr key={k.id}>
                  <td>{k.name}</td>
                  <td><code>{k.keyPrefix}...</code></td>
                  <td><span className="hf-badge">{k.role}</span></td>
                  <td>{k.revokedAt ? 'Revoked' : 'Active'}</td>
                  <td>
                    {!k.revokedAt && (
                      <button onClick={() => handleRevoke(k.id)} className="hf-btn hf-btn-sm hf-btn-danger">Revoke</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="hf-card">
        <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.05rem' }}>MCP Server Configuration</h2>
        <pre style={{ background: 'var(--bg-subtle)', padding: '0.85rem', borderRadius: 8, overflowX: 'auto', fontSize: '0.82rem' }}>
{`{
  "mcpServers": {
    "holdfast": {
      "command": "node",
      "args": ["packages/mcp-server/dist/index.js"],
      "env": {
        "HOLDFAST_API_URL": "${window.location.origin}/api/v1",
        "HOLDFAST_ORG_ID": "${activeOrg?.id || ''}",
        "HOLDFAST_API_KEY": "hf_live_your_key_here"
      }
    }
  }
}`}
        </pre>
      </div>
    </div>
  );
}
