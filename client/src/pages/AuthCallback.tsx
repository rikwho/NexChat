import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import api from '../lib/api';
import toast from 'react-hot-toast';

export default function AuthCallback() {
  const [params] = useSearchParams();
  const { setToken } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    const token = params.get('token');
    if (!token) { navigate('/login'); return; }

    // Fetch user with this token
    localStorage.setItem('accessToken', token);
    api.get('/auth/me').then(({ data }) => {
      setToken(token, data.user);
      toast.success(`Welcome, ${data.user.username}!`);
      navigate('/');
    }).catch(() => {
      navigate('/login');
    });
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg)]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-primary-500/30 border-t-primary-500 rounded-full animate-spin" />
        <p className="text-sm text-[var(--text-muted)]">Completing sign in…</p>
      </div>
    </div>
  );
}

