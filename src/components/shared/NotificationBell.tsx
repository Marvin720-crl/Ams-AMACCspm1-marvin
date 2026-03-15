'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Bell, BookOpen, UserPlus, ClipboardList, Book, Loader2, CheckCircle2, Info, GraduationCap } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { 
  getUsersAction, 
  getClassworksAction, 
  getSubmissionsAction, 
  getTermEnrollmentsAction, 
  getBorrowRequestsAction,
  getSubjectsAction,
  getAcademicRecordsAction,
  getTermsAction
} from '@/app/actions/dbActions';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

interface NotificationItem {
  id: string;
  title: string;
  description: string;
  type: 'classwork' | 'assignment-grade' | 'final-grade' | 'approval' | 'enrollment' | 'library';
  timestamp: string;
}

interface NotificationBellProps {
  onNavigate: (view: string) => void;
}

export default function NotificationBell({ onNavigate }: NotificationBellProps) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [hasOpened, setHasOpened] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const items: NotificationItem[] = [];

      if (user.role === 'student') {
        const [cws, subs, records, terms] = await Promise.all([
          getClassworksAction(), 
          getSubmissionsAction(),
          getAcademicRecordsAction(),
          getTermsAction()
        ]);
        
        const mySubs = subs.filter(s => s.studentId === user.id);
        
        // 1. New Activities
        cws.filter(cw => cw.status === 'published').forEach(cw => {
          const hasSubmitted = mySubs.some(s => s.classworkId === cw.id);
          if (!hasSubmitted) {
            items.push({
              id: `cw-${cw.id}`,
              title: "NEW ACTIVITY ASSIGNED",
              description: `You have a pending task: ${cw.title}`,
              type: 'classwork',
              timestamp: cw.createdAt
            });
          }
        });

        // 2. Assignment Grades (Leads to Classwork - Matches Pic 2)
        mySubs.filter(s => s.status === 'graded').forEach(s => {
          items.push({
            id: `grade-${s.id}`,
            title: "GRADE RELEASED",
            description: "Your assignment has been checked and graded.",
            type: 'assignment-grade',
            timestamp: s.submittedAt
          });
        });

        // 3. Official Finalized Grades (Leads to Grade Slip)
        const myRecords = records.filter(r => r.studentId === user.id);
        const endedTerms = terms.filter(t => t.status === 'ended');
        
        endedTerms.forEach(term => {
          const hasRecords = myRecords.some(r => r.termId === term.id);
          if (hasRecords) {
            items.push({
              id: `final-${term.id}`,
              title: "OFFICIAL GRADES FINALIZED",
              description: `Your final academic records for ${term.name} are now available.`,
              type: 'final-grade',
              timestamp: term.endedAt || term.createdAt
            });
          }
        });
      }

      if (user.role === 'teacher') {
        const [subs, subjects] = await Promise.all([getSubmissionsAction(), getSubjectsAction()]);
        const mySubjectIds = subjects.filter(s => s.teacherId === user.id).map(s => s.id);
        
        subs.filter(s => mySubjectIds.includes(s.classworkId.split('-')[1] || '') && s.status === 'submitted').forEach(s => {
          items.push({
            id: `sub-${s.id}`,
            title: "NEW SUBMISSION",
            description: "A student has submitted their work for checking.",
            type: 'classwork',
            timestamp: s.submittedAt
          });
        });
      }

      if (user.role === 'admin') {
        const [users, termEnr] = await Promise.all([getUsersAction(), getTermEnrollmentsAction()]);
        
        users.filter(u => u.isApproved === false).forEach(u => {
          items.push({
            id: `reg-${u.id}`,
            title: "PENDING REGISTRATION",
            description: `${u.name} is waiting for account approval.`,
            type: 'approval',
            timestamp: new Date().toISOString()
          });
        });

        termEnr.filter(te => te.status === 'pending').forEach(te => {
          items.push({
            id: `te-${te.id}`,
            title: "ENROLLMENT REQUEST",
            description: "A student is requesting to join an academic term.",
            type: 'enrollment',
            timestamp: te.enrolledAt
          });
        });
      }

      if (user.role === 'library_admin') {
        const reqs = await getBorrowRequestsAction();
        reqs.filter(r => r.status === 'pending').forEach(r => {
          items.push({
            id: `lib-${r.id}`,
            title: "BOOK REQUEST",
            description: `${r.studentName} wants to borrow ${r.bookTitle}.`,
            type: 'library',
            timestamp: r.requestedAt
          });
        });
      }

      // Remove duplicates based on ID
      const uniqueItems = Array.from(new Map(items.map(item => [item.id, item])).values());
      setNotifications(uniqueItems.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
      
      const lastSeenId = localStorage.getItem(`notif_seen_${user.id}`);
      if (uniqueItems.length > 0 && uniqueItems[0].id !== lastSeenId && !hasOpened) {
        setUnreadCount(uniqueItems.length);
      } else if (hasOpened) {
        setUnreadCount(0);
      }

    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [user, hasOpened]);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  const handleOpen = () => {
    setHasOpened(true);
    setUnreadCount(0);
    if (notifications.length > 0) {
      localStorage.setItem(`notif_seen_${user?.id}`, notifications[0].id);
    }
  };

  const handleItemClick = (type: string) => {
    let targetView = '';
    if (user?.role === 'student') {
      if (type === 'classwork' || type === 'assignment-grade') targetView = 'classwork';
      if (type === 'final-grade') targetView = 'view-card';
    } else if (user?.role === 'teacher') {
      if (type === 'classwork') targetView = 'classwork';
    } else if (user?.role === 'admin') {
      if (type === 'approval') targetView = 'users';
      if (type === 'enrollment') targetView = 'terms';
    } else if (user?.role === 'library_admin') {
      if (type === 'library') targetView = 'borrow-requests';
    }

    if (targetView) {
      onNavigate(targetView);
      setIsOpen(false);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'classwork': return <ClipboardList className="text-primary" size={16} />;
      case 'assignment-grade': return <CheckCircle2 className="text-green-600" size={16} />;
      case 'final-grade': return <GraduationCap className="text-accent" size={16} />;
      case 'approval': return <UserPlus className="text-blue-600" size={16} />;
      case 'enrollment': return <Info className="text-amber-600" size={16} />;
      case 'library': return <Book className="text-primary" size={16} />;
      default: return <Bell size={16} />;
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={(val) => { setIsOpen(val); if(val) handleOpen(); }}>
      <PopoverTrigger asChild>
        <button className="relative p-3 hover:bg-white/10 rounded-full transition-all group active:scale-95">
          <Bell className={cn("h-7 w-7 text-white/70 group-hover:text-white transition-colors", unreadCount > 0 && "animate-bounce")} />
          {unreadCount > 0 && (
            <span className="absolute top-2 right-2 h-5 min-w-5 flex items-center justify-center bg-accent text-white text-[10px] font-black rounded-full border-2 border-primary px-1 shadow-lg">
              {unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 md:w-96 p-0 border-none rounded-[2rem] shadow-3xl overflow-hidden bg-white z-[120]">
        <div className="bg-primary p-6 text-white">
          <h3 className="font-black uppercase tracking-tighter text-xl flex items-center gap-3">
            <Bell size={20} /> Notifications
          </h3>
          <p className="text-[9px] font-bold uppercase tracking-widest text-white/60 mt-1">Updates requiring your attention</p>
        </div>
        
        <div className="max-h-[400px] overflow-y-auto no-scrollbar py-4">
          {loading && notifications.length === 0 ? (
            <div className="p-10 text-center">
              <Loader2 className="animate-spin text-primary mx-auto mb-2" />
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Syncing Intel...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-12 text-center space-y-4">
              <div className="h-16 w-16 rounded-[1.5rem] bg-muted/50 mx-auto flex items-center justify-center text-muted-foreground/20">
                <Bell size={32} />
              </div>
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">No new activities detected</p>
            </div>
          ) : (
            <div className="divide-y divide-primary/5">
              {notifications.map((n) => (
                <div 
                  key={n.id} 
                  onClick={() => handleItemClick(n.type)}
                  className="p-5 hover:bg-primary/[0.02] transition-colors cursor-pointer group"
                >
                  <div className="flex gap-4">
                    <div className="h-10 w-10 rounded-xl bg-primary/5 flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-white transition-colors">
                      {getIcon(n.type)}
                    </div>
                    <div className="space-y-1 overflow-hidden">
                      <p className="font-black text-xs uppercase tracking-tight text-foreground leading-none">{n.title}</p>
                      <p className="text-[11px] font-medium text-muted-foreground leading-relaxed">{n.description}</p>
                      <p className="text-[8px] font-black uppercase tracking-widest text-primary/40 pt-1">
                        {new Date(n.timestamp).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        
        <div className="bg-muted/30 p-4 text-center">
          <button onClick={() => setIsOpen(false)} className="text-[9px] font-black uppercase tracking-[0.2em] text-primary hover:underline">
            Acknowledge All Updates
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
