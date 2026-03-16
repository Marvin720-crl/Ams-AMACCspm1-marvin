'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Bell, BookOpen, UserPlus, ClipboardList, Book, Loader2, CheckCircle2, Info, GraduationCap, Clock, Send } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { 
  getUsersAction, 
  getClassworksAction, 
  getSubmissionsAction, 
  getTermEnrollmentsAction, 
  getBorrowRequestsAction,
  getSubjectsAction,
  getAcademicRecordsAction,
  getTermsAction,
  getEnrollmentsAction
} from '@/app/actions/dbActions';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

interface NotificationItem {
  id: string;
  title: string;
  description: string;
  type: 'classwork' | 'assignment-grade' | 'final-grade' | 'approval' | 'enrollment' | 'library' | 'submission';
  timestamp: string;
  meta?: {
    subjectId?: string;
    classworkId?: string;
    studentId?: string;
    termId?: string;
  };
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
        const [cws, subs, records, terms, enrollments, allSubjects] = await Promise.all([
          getClassworksAction(), 
          getSubmissionsAction(),
          getAcademicRecordsAction(),
          getTermsAction(),
          getEnrollmentsAction(),
          getSubjectsAction()
        ]);
        
        const myApprovedSubjectIds = enrollments
          .filter(e => e.studentId === user.id && e.status === 'approved')
          .map(e => e.subjectId);

        const mySubs = subs.filter(s => s.studentId === user.id);
        
        // 1. New Activities
        cws.filter(cw => cw.status === 'published' && myApprovedSubjectIds.includes(cw.subjectId)).forEach(cw => {
          const hasSubmitted = mySubs.some(s => s.classworkId === cw.id);
          const subject = allSubjects.find(s => s.id === cw.subjectId);
          if (!hasSubmitted) {
            items.push({
              id: `cw-${cw.id}`,
              title: `NEW TASK: ${cw.title}`,
              description: `Subject: ${subject?.name || 'Class'} | Deadline: ${format(new Date(cw.dueDate), "MMM dd, h:mm a")}`,
              type: 'classwork',
              timestamp: cw.createdAt,
              meta: { subjectId: cw.subjectId, classworkId: cw.id }
            });
          }
        });

        // 2. Assignment Grades
        mySubs.filter(s => s.status === 'graded').forEach(s => {
          const cw = cws.find(c => c.id === s.classworkId);
          const subject = allSubjects.find(subj => subj.id === cw?.subjectId);
          if (cw && myApprovedSubjectIds.includes(cw.subjectId)) {
            items.push({
              id: `grade-${s.id}`,
              title: `GRADE RELEASED: ${cw.title}`,
              description: `Subject: ${subject?.name || 'Class'} | Review your score in Classwork.`,
              type: 'assignment-grade',
              timestamp: s.submittedAt,
              meta: { subjectId: cw.subjectId, classworkId: cw.id }
            });
          }
        });

        // 3. Official Finalized Grades
        const myRecords = records.filter(r => r.studentId === user.id);
        const endedTerms = terms.filter(t => t.status === 'ended');
        endedTerms.forEach(term => {
          if (myRecords.some(r => r.termId === term.id)) {
            items.push({
              id: `final-${term.id}`,
              title: "OFFICIAL GRADES FINALIZED",
              description: `Your records for ${term.name} are now archived in Grade Slip.`,
              type: 'final-grade',
              timestamp: term.endedAt || term.createdAt,
              meta: { termId: term.id }
            });
          }
        });
      }

      if (user.role === 'teacher') {
        const [subs, subjects, users, classworks] = await Promise.all([
          getSubmissionsAction(), 
          getSubjectsAction(),
          getUsersAction(),
          getClassworksAction()
        ]);
        const mySubjectIds = subjects.filter(s => s.teacherId === user.id).map(s => s.id);
        
        subs.filter(s => s.status === 'submitted').forEach(s => {
          const cw = classworks.find(c => c.id === s.classworkId);
          const subject = subjects.find(subj => subj.id === cw?.subjectId);
          const student = users.find(u => u.id === s.studentId);
          
          if (cw && mySubjectIds.includes(cw.subjectId)) {
            items.push({
              id: `sub-${s.id}`,
              title: `SUBMISSION: ${student?.name || 'Student'}`,
              description: `Subject: ${subject?.name || 'Class'} | Task: ${cw.title} | Time: ${format(new Date(s.submittedAt), "h:mm a")}`,
              type: 'submission',
              timestamp: s.submittedAt,
              meta: { subjectId: cw.subjectId, classworkId: cw.id, studentId: s.studentId }
            });
          }
        });
      }

      if (user.role === 'admin') {
        const [users, termEnr, allTerms] = await Promise.all([getUsersAction(), getTermEnrollmentsAction(), getTermsAction()]);
        
        users.filter(u => u.isApproved === false).forEach(u => {
          items.push({
            id: `reg-${u.id}`,
            title: "PENDING REGISTRATION",
            description: `${u.name} (${u.id}) is requesting account authorization.`,
            type: 'approval',
            timestamp: new Date().toISOString()
          });
        });

        termEnr.filter(te => te.status === 'pending').forEach(te => {
          const term = allTerms.find(t => t.id === te.termId);
          items.push({
            id: `te-${te.id}`,
            title: "TERM ENROLLMENT REQUEST",
            description: `A student is requesting entry to ${term?.name || 'Academic Term'}.`,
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
            title: "BOOK BORROW REQUEST",
            description: `${r.studentName} is requesting "${r.bookTitle}".`,
            type: 'library',
            timestamp: r.requestedAt
          });
        });
      }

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

  const handleItemClick = (n: NotificationItem) => {
    let targetView = '';
    
    // Set signal for deep linking
    if (n.meta) {
      localStorage.setItem('notif_deep_link', JSON.stringify({ ...n.meta, type: n.type }));
    }

    if (user?.role === 'student') {
      if (n.type === 'classwork' || n.type === 'assignment-grade') targetView = 'classwork';
      if (n.type === 'final-grade') targetView = 'view-card';
    } else if (user?.role === 'teacher') {
      if (n.type === 'submission') targetView = 'classwork';
    } else if (user?.role === 'admin') {
      if (n.type === 'approval') targetView = 'users';
      if (n.type === 'enrollment') targetView = 'terms';
    } else if (user?.role === 'library_admin') {
      if (n.type === 'library') targetView = 'borrow-requests';
    }

    if (targetView) {
      onNavigate(targetView);
      setIsOpen(false);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'classwork': return <ClipboardList className="text-[#D1432A]" size={16} />;
      case 'submission': return <Send className="text-blue-500" size={16} />;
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
      <PopoverContent className="w-[90vw] max-w-[420px] p-0 border-none rounded-[2.5rem] shadow-3xl overflow-hidden bg-white z-[120]">
        <div className="bg-[#D1432A] p-8 text-white">
          <h3 className="font-black uppercase tracking-tighter text-2xl flex items-center gap-3">
            <Bell size={24} /> NOTIFICATIONS
          </h3>
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/60 mt-2">Updates requiring your attention</p>
        </div>
        
        <div className="max-h-[450px] overflow-y-auto no-scrollbar py-2">
          {loading && notifications.length === 0 ? (
            <div className="p-16 text-center">
              <Loader2 className="animate-spin text-primary mx-auto mb-4 h-10 w-10" />
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Syncing academic intel...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-20 text-center space-y-4">
              <div className="h-20 w-20 rounded-[2rem] bg-muted/50 mx-auto flex items-center justify-center text-muted-foreground/20">
                <Bell size={40} />
              </div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Workspace clear</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-50">
              {notifications.map((n) => (
                <div 
                  key={n.id} 
                  onClick={() => handleItemClick(n)}
                  className="p-6 hover:bg-slate-50 transition-colors cursor-pointer group"
                >
                  <div className="flex gap-5">
                    <div className="h-12 w-12 rounded-2xl bg-muted/30 flex items-center justify-center shrink-0 group-hover:bg-white group-hover:shadow-md transition-all">
                      {getIcon(n.type)}
                    </div>
                    <div className="space-y-1.5 overflow-hidden">
                      <p className="font-black text-sm uppercase tracking-tight text-slate-800 leading-none">{n.title}</p>
                      <p className="text-xs font-medium text-slate-500 leading-relaxed">{n.description}</p>
                      <p className="text-[9px] font-black uppercase tracking-widest text-primary/30 pt-1 flex items-center gap-1">
                        <Clock size={10} />
                        {format(new Date(n.timestamp), "MMM dd, yyyy")}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        
        <div className="bg-[#CFD8DC]/40 p-6 text-center border-t border-slate-100">
          <button 
            onClick={() => setIsOpen(false)} 
            className="text-[11px] font-black uppercase tracking-[0.2em] text-[#D1432A] hover:underline transition-all"
          >
            ACKNOWLEDGE ALL UPDATES
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
