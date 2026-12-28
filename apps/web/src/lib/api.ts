const API_BASE = (import.meta as any).env?.VITE_API_URL || '';

function resolveUrl(path: string): string {
  if (path.startsWith('http')) return path;
  if (API_BASE) {
    return `${API_BASE.replace(/\/$/, '')}${path}`;
  }
  return path;
}

class ApiClient {
  private accessToken: string | null = localStorage.getItem('hf_access_token');
  private orgId: string | null = localStorage.getItem('hf_org_id');

  setAccessToken(token: string | null) {
    this.accessToken = token;
    if (token) localStorage.setItem('hf_access_token', token);
    else localStorage.removeItem('hf_access_token');
  }

  getAccessToken() {
    return this.accessToken;
  }

  setOrgId(orgId: string | null) {
    this.orgId = orgId;
    if (orgId) localStorage.setItem('hf_org_id', orgId);
    else localStorage.removeItem('hf_org_id');
  }

  getOrgId() {
    return this.orgId;
  }

  async request<T = any>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
    const headers = new Headers(options.headers || {});
    if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
      headers.set('Content-Type', 'application/json');
    }
    if (this.accessToken) {
      headers.set('Authorization', `Bearer ${this.accessToken}`);
    }
    if (this.orgId) {
      headers.set('x-organization-id', this.orgId);
    }

    const res = await fetch(resolveUrl(path), {
      ...options,
      headers,
      credentials: 'include',
    });

    if (res.status === 401 && retry && !path.includes('/auth/refresh') && !path.includes('/auth/login')) {
      const refreshed = await this.tryRefresh();
      if (refreshed) {
        return this.request<T>(path, options, false);
      }
    }

    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.text();

    if (!res.ok) {
      const msg = (data as any)?.error?.message || (data as any)?.message || `HTTP ${res.status}`;
      throw new Error(msg);
    }

    return data as T;
  }

  private async tryRefresh(): Promise<boolean> {
    try {
      const res = await fetch(resolveUrl('/api/v1/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data.accessToken) {
        this.setAccessToken(data.accessToken);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  // Auth
  register(body: { email: string; password: string; fullName: string; organizationName?: string }) {
    return this.request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify(body) });
  }

  login(body: { email: string; password: string }) {
    return this.request('/api/v1/auth/login', { method: 'POST', body: JSON.stringify(body) });
  }

  logout() {
    return this.request('/api/v1/auth/logout', { method: 'POST' });
  }

  me() {
    return this.request('/api/v1/auth/me');
  }

  updateProfile(body: { fullName?: string; currentPassword?: string; newPassword?: string }) {
    return this.request('/api/v1/auth/profile', { method: 'PATCH', body: JSON.stringify(body) });
  }

  forgotPassword(email: string) {
    return this.request('/api/v1/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
  }

  resetPassword(token: string, newPassword: string) {
    return this.request('/api/v1/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, newPassword }) });
  }

  sendOtp(email: string) {
    return this.request('/api/v1/auth/send-otp', { method: 'POST', body: JSON.stringify({ email }) });
  }

  verifyOtp(email: string, otp: string) {
    return this.request('/api/v1/auth/verify-otp', { method: 'POST', body: JSON.stringify({ email, otp }) });
  }

  // Organizations & Team
  createOrg(name: string) {
    return this.request('/api/v1/orgs', { method: 'POST', body: JSON.stringify({ name }) });
  }

  updateOrg(orgId: string, body: { name?: string; paypalMode?: 'SANDBOX' | 'LIVE'; aiProvider?: string }) {
    return this.request(`/api/v1/orgs/${orgId}`, { method: 'PATCH', body: JSON.stringify(body) });
  }

  listMembers(orgId: string) {
    return this.request(`/api/v1/orgs/${orgId}/members`);
  }

  inviteMember(orgId: string, email: string, role: string) {
    return this.request(`/api/v1/orgs/${orgId}/invites`, { method: 'POST', body: JSON.stringify({ email, role }) });
  }

  acceptInvite(token: string) {
    return this.request('/api/v1/orgs/invites/accept', { method: 'POST', body: JSON.stringify({ token }) });
  }

  updateMemberRole(orgId: string, userId: string, role: string) {
    return this.request(`/api/v1/orgs/${orgId}/members/${userId}`, { method: 'PATCH', body: JSON.stringify({ role }) });
  }

  removeMember(orgId: string, userId: string) {
    return this.request(`/api/v1/orgs/${orgId}/members/${userId}`, { method: 'DELETE' });
  }

  // API Keys
  listApiKeys(orgId: string) {
    return this.request(`/api/v1/orgs/${orgId}/api-keys`);
  }

  createApiKey(orgId: string, name: string, role: string) {
    return this.request(`/api/v1/orgs/${orgId}/api-keys`, { method: 'POST', body: JSON.stringify({ name, role }) });
  }

  revokeApiKey(orgId: string, keyId: string) {
    return this.request(`/api/v1/orgs/${orgId}/api-keys/${keyId}`, { method: 'DELETE' });
  }

  // Notifications
  listNotifications(orgId: string) {
    return this.request(`/api/v1/orgs/${orgId}/notifications`);
  }

  markNotificationRead(orgId: string, id: string) {
    return this.request(`/api/v1/orgs/${orgId}/notifications/${id}/read`, { method: 'POST' });
  }

  // Contracts & Financial Lifecycle (Tenant-Isolated)
  listContracts(orgId: string, params?: { search?: string; status?: string; page?: number }) {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.status) q.set('status', params.status);
    if (params?.page) q.set('page', String(params.page));
    const qs = q.toString() ? `?${q.toString()}` : '';
    return this.request(`/api/v1/orgs/${orgId}/contracts${qs}`);
  }

  createContract(orgId: string, body: any) {
    return this.request(`/api/v1/orgs/${orgId}/contracts`, { method: 'POST', body: JSON.stringify(body) });
  }

  authorizeContract(orgId: string, contractId: string) {
    return this.request(`/api/v1/orgs/${orgId}/contracts/${contractId}/authorize`, { method: 'POST' });
  }

  submitMilestone(orgId: string, contractId: string, milestoneId: string, payload: any, aiProvider?: string) {
    return this.request(`/api/v1/orgs/${orgId}/contracts/${contractId}/milestones/${milestoneId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ payload, ai_provider: aiProvider }),
    });
  }

  approveMilestoneCapture(orgId: string, contractId: string, milestoneId: string) {
    return this.request(`/api/v1/orgs/${orgId}/contracts/${contractId}/milestones/${milestoneId}/approve-capture`, {
      method: 'POST',
    });
  }

  voidContract(orgId: string, contractId: string) {
    return this.request(`/api/v1/orgs/${orgId}/contracts/${contractId}/void`, { method: 'POST' });
  }

  reconcileContract(orgId: string, contractId: string) {
    return this.request(`/api/v1/orgs/${orgId}/contracts/${contractId}/reconcile`, { method: 'POST' });
  }

  listReceipts(orgId: string) {
    return this.request(`/api/v1/orgs/${orgId}/receipts`);
  }

  verifyReceipt(receipt: any) {
    return this.request('/api/v1/receipts/verify', { method: 'POST', body: JSON.stringify({ receipt }) });
  }

  listExpiringAuthorizations(orgId: string) {
    return this.request(`/api/v1/orgs/${orgId}/expiring-authorizations`);
  }

  listApprovals(orgId: string) {
    return this.request(`/api/v1/orgs/${orgId}/approvals`);
  }

  listAuditLogs(orgId: string) {
    return this.request(`/api/v1/orgs/${orgId}/audit-logs`);
  }

  // System Status & PayPal Connection
  getStatus() {
    return this.request('/api/status');
  }

  testPayPalConnection() {
    return this.request('/api/paypal/test-connection', { method: 'POST' });
  }

  // Multi-Provider Orchestration & Webhooks
  listProviders() {
    return this.request('/api/v1/providers');
  }

  getProvidersHealth(orgId: string) {
    return this.request(`/api/v1/orgs/${orgId}/providers/health`);
  }

  listWebhooks(orgId: string) {
    return this.request(`/api/v1/orgs/${orgId}/webhooks`);
  }

  createWebhook(orgId: string, url: string, events: string[]) {
    return this.request(`/api/v1/orgs/${orgId}/webhooks`, {
      method: 'POST',
      body: JSON.stringify({ url, events }),
    });
  }

  deleteWebhook(orgId: string, webhookId: string) {
    return this.request(`/api/v1/orgs/${orgId}/webhooks/${webhookId}`, { method: 'DELETE' });
  }
}

export const api = new ApiClient();
