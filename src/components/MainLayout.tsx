import React from 'react';
import { Outlet, NavLink } from 'react-router';
import { Trophy, Home, User } from 'lucide-react';
import { cn } from '../lib/utils';

export default function MainLayout() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] flex flex-col font-sans pb-20 md:pb-0 md:pl-20">
      
      {/* Mobile Bottom Nav Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-dark-800 border-t border-dark-700 flex items-center justify-around z-50">
        <NavItem to="/" icon={<Home />} label="Home" />
        <NavItem to="/rankings" icon={<Trophy />} label="Rankings" />
        <NavItem to="/profile" icon={<User />} label="Profile" />
      </div>

      {/* Desktop Side Nav Bar */}
      <div className="hidden md:flex fixed top-0 left-0 bottom-0 w-20 bg-dark-800 border-r border-dark-700 flex-col items-center py-8 gap-8 z-50">
        <div className="w-10 h-10 rounded-full bg-primary-600 flex items-center justify-center font-display font-bold glow-red">
          FB
        </div>
        <div className="flex flex-col gap-6 mt-10">
          <NavItem to="/" icon={<Home size={28} />} label="Home" isDesktop />
          <NavItem to="/rankings" icon={<Trophy size={28} />} label="Rankings" isDesktop />
          <NavItem to="/profile" icon={<User size={28} />} label="Profile" isDesktop />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8">
        <Outlet />
      </div>
    </div>
  );
}

function NavItem({ to, icon, label, isDesktop = false }: { to: string, icon: React.ReactNode, label: string, isDesktop?: boolean }) {
  return (
    <NavLink 
      to={to} 
      className={({ isActive }) => cn(
        "flex flex-col items-center justify-center gap-1 text-gray-500 hover:text-white transition-colors relative",
        isActive && "text-red-500 hover:text-red-400 glow-text-red"
      )}
    >
      {({ isActive }) => (
        <>
          {icon}
          {!isDesktop && <span className="text-[10px] uppercase font-bold tracking-wider">{label}</span>}
          {isDesktop && isActive && (
            <div className="absolute -left-[20px] w-1 h-8 bg-red-500 rounded-r-full glow-red" />
          )}
        </>
      )}
    </NavLink>
  );
}
