import { Outlet } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import Topbar from './Topbar.jsx';
import { getUser } from '../../lib/auth.js';

export default function PractitionerLayout() {
  const user = getUser();

  return (
    <div className="min-h-screen bg-champagne-100">
      <div className="flex items-center gap-2 px-8 pt-6">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rosegold-500 text-white">
          <Sparkles size={16} />
        </span>
        <span className="font-serif text-xl font-semibold text-ink">Glow Medspa</span>
      </div>
      <Topbar title="My Patients" user={user} />
      <main className="px-8 py-7">
        <Outlet />
      </main>
    </div>
  );
}
