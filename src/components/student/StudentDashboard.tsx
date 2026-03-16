'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import Layout from '../shared/Layout';

import {
  Calendar,
  BookOpen,
  Monitor,
  GraduationCap,
  Loader2,
  ArrowRight,
  Users,
  QrCode,
  X,
  Book,
  ClipboardList,
  UserPlus,
  Library as LibraryIcon,
  Bell,
  Clock,
  Smartphone,
  Mail,
  ShieldCheck,
  Barcode,
  User as UserIcon
} from 'lucide-react';

import { motion } from 'framer-motion';
import { format, isFuture, parseISO } from 'date-fns';

import MySubjects from './MySubjects';
import MakeRequest from './MakeRequest';
import MyRequests from './MyRequests';
import MySessions from './MySessions';
import EnrollSubject from './EnrollSubject';
import Library from './Library';
import Classwork from './Classwork';
import GradeSlip from './GradeSlip';
import ProfileView from '../shared/ProfileView';

import {
  getEnrollmentsAction,
  getSubjectsAction,
  getLabRequestsAction,
  getTermsAction,
  getTermEnrollmentsAction,
  requestTermEnrollmentAction,
  getClassworksAction,
  getSubmissionsAction
} from '@/app/actions/dbActions';

import {
  Term,
  TermEnrollment,
  Classwork as ClassworkType,
  Submission,
  Subject
} from '@/utils/storage';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose
} from '@/components/ui/dialog';
import { QRCodeSVG as QRCode } from 'qrcode.react';

import { toast } from 'sonner';
import { cn } from '@/lib/utils';

// Standard Functional Barcode Component (Scannable)
const VisualBarcode = ({ value }: { value: string }) => {
  const bars = value.split('').map((char, i) => {
    const digit = parseInt(char) || 0;
    const width = (digit % 2 === 0) ? 6 : 3;
    const height = 48;
    const gap = 4;
    const x = i * (6 + gap);
    return (
      <rect 
        key={i} 
        x={x} 
        y={0} 
        width={width} 
        height={height} 
        fill="#D1432A" 
        rx={2}
      />
    );
  });

  return (
    <svg 
      width={value.length * 10} 
      height="48" 
      viewBox={`0 0 ${value.length * 10} 48`} 
      className="mx-auto"
    >
      {bars}
    </svg>
  );
};

function ActionCard({ icon: Icon, label, onClick }: { icon: any, label: string, onClick: () => void }) {
  return (
    <Card 
      onClick={onClick}
      className="flex flex-col items-start justify-between p-8 bg-white rounded-[2.5rem] shadow-xl border-none hover:shadow-2xl transition-all cursor-pointer group hover:-translate-y-1 min-h-[160px]"
    >
      <div className="p-3 bg-primary/5 rounded-2xl group-hover:bg-primary transition-colors">
        <Icon className="text-primary group-hover:text-white h-6 w-6 transition-transform" />
      </div>
      <span className="font-black text-[11px] sm:text-xs uppercase tracking-[0.2em] text-foreground group-hover:text-primary transition-colors mt-4">
        {label}
      </span>
    </Card>
  );
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const [currentView, setCurrentView] = useState('home');
  const [todayClasses, setTodayClasses] = useState<TodayClass[]>([]);
  const [upcomingDeadlines, setUpcomingDeadlines] = useState<ClassworkType[]>([]);
  const [activeTerms, setActiveTerms] = useState<Term[]>([]);
  const [myTermEnrollments, setMyTermEnrollments] = useState<TermEnrollment[]>([]);
  const [loading, setLoading] = useState(true);

  const userId = user?.id;

  // Deep Linking Effect
  useEffect(() => {
    const signal = localStorage.getItem('notif_deep_link');
    if (signal && user?.role === 'student') {
      try {
        const { type } = JSON.parse(signal);
        if (type === 'classwork' || type === 'assignment-grade') {
          setCurrentView('classwork');
        }
      } catch (e) {
        console.error("Deep link signal error", e);
      }
    }
  }, [currentView, user?.role]);

  useEffect(() => {
    if (userId) loadData();
  }, [currentView, userId]);

  const loadData = async () => {
    if (!user) return;
    setLoading(true);

    try {
      const [
        terms,
        termEnrollments,
        enrollments,
        subjects,
        requests,
        allClassworks,
        allSubmissions
      ] = await Promise.all([
        getTermsAction(),
        getTermEnrollmentsAction(),
        getEnrollmentsAction(),
        getSubjectsAction(),
        getLabRequestsAction(),
        getClassworksAction(),
        getSubmissionsAction()
      ]);

      const active = terms.filter(t => t.status === 'active');
      setActiveTerms(active);

      const myTerms = termEnrollments.filter(e => e.studentId === user.id);
      setMyTermEnrollments(myTerms);

      const myEnrollments = enrollments.filter(
        e => e.studentId === user.id && e.status === 'approved'
      );
      const mySubjectIds = myEnrollments.map(e => e.subjectId);
      const mySubjects = subjects.filter(s => mySubjectIds.includes(s.id));

      if (currentView === 'home') {
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const todayDay = days[new Date().getDay()];
        const now = new Date();

        const regularClasses: TodayClass[] = mySubjects.flatMap(subject => {
          if (!subject.schedules) return [];
          return subject.schedules
            .filter(s => s.day === todayDay)
            .map(s => {
              const start = new Date();
              const end = new Date();
              const [sh, sm] = s.startTime.split(':').map(Number);
              const [eh, em] = s.dismissalTime.split(':').map(Number);
              start.setHours(sh, sm, 0);
              end.setHours(eh, em, 0);

              let status: 'ongoing' | 'upcoming' | 'ended' = 'upcoming';
              if (now >= start && now <= end) status = 'ongoing';
              else if (now > end) status = 'ended';

              return {
                name: subject.name,
                time: `${s.startTime} - ${s.dismissalTime}`,
                teacher: subject.teacherName,
                type: 'class',
                status
              };
            });
        });

        const todayStr = now.toISOString().split('T')[0];
        const labClasses: TodayClass[] = requests
          .filter(r => r.studentId === user.id && r.status === 'approved' && r.startTime.startsWith(todayStr))
          .map(r => {
            const subject = mySubjects.find(s => s.id === r.subjectId);
            const start = new Date(r.startTime);
            const end = new Date(r.endTime);
            let status: 'ongoing' | 'upcoming' | 'ended' = 'upcoming';
            if (now >= start && now <= end) status = 'ongoing';
            else if (now > end) status = 'ended';

            return {
              name: subject?.name || 'Lab Session',
              time: `${start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - ${end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
              teacher: subject?.teacherName || 'N/A',
              type: 'lab',
              status
            };
          });

        setTodayClasses([...regularClasses, ...labClasses].sort((a, b) => a.time.localeCompare(b.time)));

        const mySubmissions = allSubmissions.filter(s => s.studentId === user.id);
        const upcoming = allClassworks
          .filter(cw => mySubjectIds.includes(cw.subjectId) && cw.status === 'published')
          .filter(cw => {
            const hasSubmitted = mySubmissions.some(s => s.classworkId === cw.id);
            return !hasSubmitted && isFuture(parseISO(cw.dueDate));
          })
          .sort((a, b) => parseISO(a.dueDate).getTime() - parseISO(b.dueDate).getTime())
          .slice(0, 5);

        setUpcomingDeadlines(upcoming);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleTermEnroll = async (termId: string) => {
    try {
      await requestTermEnrollmentAction(user!.id, termId);
      toast.success("Enrollment request submitted.");
      loadData();
    } catch (e) {
      toast.error("Failed to submit request.");
    }
  };

  const renderHome = () => {
    const unenrolledTerms = activeTerms.filter(t => !myTermEnrollments.some(e => e.termId === t.id));
    const pendingTerms = activeTerms.filter(t => myTermEnrollments.some(e => e.termId === t.id && e.status === 'pending'));
    const approvedTermIds = myTermEnrollments.filter(e => e.status === 'approved').map(e => e.termId);
    const approvedTerms = activeTerms.filter(t => approvedTermIds.includes(t.id));

    return (
      <div className="space-y-12 pb-24">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <h2 className="text-4xl font-black text-primary tracking-tighter uppercase leading-none">
              Student Hub
            </h2>
            <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.4em] mt-2">
              Welcome back, {user?.name}
            </p>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            <Dialog>
              <DialogTrigger asChild>
                <button className="h-14 px-6 bg-white rounded-2xl flex items-center justify-center gap-4 shadow-xl border border-primary/5 hover:border-primary transition-all active:scale-95 group">
                  <QrCode className="h-6 w-6 text-primary" />
                  <div className="h-8 w-px bg-primary/10" />
                  <Barcode className="h-6 w-6 text-primary" />
                </button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-xl p-0 overflow-hidden border-none rounded-[2.5rem] shadow-3xl">
                <DialogHeader className="sr-only">
                  <DialogTitle>Digital Identity Card</DialogTitle>
                  <DialogDescription>Universal Identity Protocol</DialogDescription>
                </DialogHeader>
                <div className="bg-white flex flex-col h-full overflow-y-auto no-scrollbar max-h-[90vh]">
                  <div className="bg-primary p-8 text-white flex items-start gap-6 relative">
                    <div className="w-24 h-24 rounded-2xl bg-white/20 flex items-center justify-center overflow-hidden border-2 border-white/20 shrink-0 shadow-xl">
                      {user?.profilePic ? (
                        <img src={user.profilePic} alt="profile" className="w-full h-full object-cover" />
                      ) : (
                        <UserIcon size={48} />
                      )}
                    </div>
                    <div className="flex-1 space-y-1 mt-1">
                      <h3 className="text-2xl font-black uppercase tracking-tight leading-tight leading-none">{user?.name}</h3>
                      <div className="space-y-0.5 pt-2">
                        <p className="text-xs font-bold opacity-90 uppercase tracking-widest">ID: {user?.id}</p>
                        <p className="text-xs font-bold opacity-90 uppercase tracking-widest">Year: {user?.year || 'N/A'}</p>
                        <p className="text-xs font-bold opacity-90 uppercase tracking-widest">Program: {user?.program || 'N/A'}</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-8 grid grid-cols-2 gap-6 bg-slate-50/50">
                    <div className="bg-white rounded-3xl p-8 flex flex-col items-center justify-center border-2 border-primary/5 shadow-xl transition-transform hover:scale-[1.02]">
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#D1432A]/40 mb-6">QUICK ID SCAN</p>
                      <QRCode value={user?.id || ''} size={140} includeMargin />
                    </div>
                    <div className="bg-white rounded-3xl p-8 flex flex-col items-center justify-center border-2 border-primary/5 shadow-xl transition-transform hover:scale-[1.02]">
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#D1432A]/40 mb-6">ASSET BARCODE</p>
                      <div className="flex items-center justify-center h-16 w-full">
                        <VisualBarcode value={user?.id || ''} />
                      </div>
                      <p className="mt-6 font-black text-sm tracking-[0.4em] text-foreground">{user?.id}</p>
                    </div>
                  </div>

                  <div className="px-8 grid grid-cols-2 gap-4 py-6">
                    <div className="p-5 rounded-2xl border border-primary/5 flex items-center gap-4 bg-white shadow-sm">
                      <div className="h-10 w-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary">
                        <Mail size={20} />
                      </div>
                      <div className="overflow-hidden">
                        <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Email</p>
                        <p className="text-xs font-black truncate text-primary">{user?.email}</p>
                      </div>
                    </div>
                    <div className="p-5 rounded-2xl border border-green-100 flex items-center gap-4 bg-green-50/30 shadow-sm">
                      <div className="h-10 w-10 rounded-xl bg-green-100 flex items-center justify-center text-green-600">
                        <ShieldCheck size={20} />
                      </div>
                      <div>
                        <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">Status</p>
                        <p className="text-xs font-black text-green-600 uppercase tracking-tighter">Verified Active</p>
                      </div>
                    </div>
                  </div>

                  <div className="px-8 pb-10 space-y-4">
                    <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground ml-1">Emergency Contact</h4>
                    <div className="p-8 rounded-[2rem] border border-primary/5 bg-slate-50/50 space-y-4 shadow-inner">
                      <div className="grid grid-cols-[80px_1fr] items-center gap-2">
                        <span className="font-black text-muted-foreground uppercase text-[10px] tracking-widest">Name:</span>
                        <span className="font-bold text-sm text-foreground uppercase truncate">{user?.emergencyContactName || 'N/A'}</span>
                      </div>
                      <div className="grid grid-cols-[80px_1fr] items-center gap-2">
                        <span className="font-black text-muted-foreground uppercase text-[10px] tracking-widest">Address:</span>
                        <span className="font-bold text-sm text-foreground uppercase truncate">{user?.emergencyContactAddress || 'N/A'}</span>
                      </div>
                      <div className="grid grid-cols-[80px_1fr] items-center gap-2">
                        <span className="font-black text-muted-foreground uppercase text-[10px] tracking-widest">Tel. No:</span>
                        <span className="font-bold text-sm text-foreground">{user?.emergencyContactPhone || 'N/A'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            {approvedTerms.map(term => (
              <div key={term.id} className="h-12 flex items-center bg-green-600 text-white font-black uppercase text-[9px] tracking-widest px-6 rounded-full shadow-lg shadow-green-600/20">
                Enrolled: {term.name}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          <ActionCard icon={Smartphone} label="My Subjects" onClick={() => setCurrentView('subjects')} />
          <ActionCard icon={ClipboardList} label="Classwork" onClick={() => setCurrentView('classwork')} />
          <ActionCard icon={UserPlus} label="Enroll" onClick={() => setCurrentView('enroll')} />
          <ActionCard icon={LibraryIcon} label="Library" onClick={() => setCurrentView('library')} />
        </div>

        {(unenrolledTerms.length > 0 || pendingTerms.length > 0) && (
          <div className="grid grid-cols-1 gap-8">
            {unenrolledTerms.map(term => (
              <Card key={term.id} className="p-10 rounded-[2.5rem] border-none shadow-xl bg-white flex flex-col md:flex-row items-center justify-between gap-8 group">
                <div className="flex items-center gap-6">
                  <div className="h-16 w-16 rounded-[1.5rem] bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                    <GraduationCap size={32} />
                  </div>
                  <div>
                    <h3 className="font-black text-2xl uppercase tracking-tight">{term.name}</h3>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.3em]">Active Academic Term</p>
                  </div>
                </div>
                <Button 
                  onClick={() => handleTermEnroll(term.id)} 
                  className="w-full md:w-auto h-16 px-16 rounded-2xl bg-primary hover:bg-primary/90 text-white font-black uppercase text-xs tracking-[0.3em] shadow-2xl shadow-primary/20 transition-all active:scale-95"
                >
                  Join Academic Term
                </Button>
              </Card>
            ))}
            {pendingTerms.map(term => (
              <Card key={term.id} className="p-10 rounded-[2.5rem] bg-amber-50/50 border-2 border-amber-100/50 flex items-center gap-8">
                <div className="h-16 w-16 rounded-[1.5rem] bg-amber-100 flex items-center justify-center text-amber-600"><Loader2 className="animate-spin" size={32} /></div>
                <div>
                  <p className="font-black text-2xl uppercase tracking-tight text-amber-900">{term.name}</p>
                  <p className="text-[10px] font-black text-amber-700/60 uppercase tracking-[0.3em]">Awaiting admin approval</p>
                </div>
              </Card>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2">
            <Card className="p-10 rounded-[3rem] border-none shadow-2xl bg-white space-y-10 min-h-[450px]">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                    <Calendar size={24} />
                  </div>
                  <h3 className="font-black text-2xl uppercase tracking-tighter">Today's Schedule</h3>
                </div>
                <span className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.3em]">
                  {format(new Date(), 'EEE MMM dd yyyy')}
                </span>
              </div>

              {loading ? (
                <div className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" size={40} /></div>
              ) : todayClasses.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-20 border-4 border-dashed border-primary/5 rounded-[2.5rem]">
                  <p className="text-sm font-black text-muted-foreground/40 uppercase tracking-[0.4em]">No classes scheduled today</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {todayClasses.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between border-b border-primary/5 pb-6 last:border-0 last:pb-0 hover:bg-primary/[0.01] transition-colors rounded-xl p-4">
                      <div className="flex items-center gap-6">
                        <div className="p-4 bg-primary/10 rounded-[1.25rem] text-primary">
                          {item.type === 'class' ? <BookOpen size={24} /> : <Monitor size={24} />}
                        </div>
                        <div>
                          <p className="font-black text-primary text-xl uppercase leading-tight tracking-tight">{item.name}</p>
                          <p className="text-[11px] font-black text-muted-foreground uppercase tracking-widest mt-1.5 flex items-center gap-2">
                            <Clock size={12} /> {item.time} • {item.teacher}
                          </p>
                        </div>
                      </div>
                      <Badge className={cn("rounded-full px-4 py-1.5 font-black text-[9px] uppercase tracking-widest border-none shadow-md", 
                        item.status === 'ongoing' ? "bg-green-500 text-white" : "bg-primary/10 text-primary")}>
                        {item.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="lg:col-span-1">
            <Card className="p-10 rounded-[3rem] border-none shadow-2xl bg-white space-y-10 min-h-[450px] flex flex-col">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-2xl bg-red-50 flex items-center justify-center text-primary">
                  <Bell size={24} />
                </div>
                <h3 className="font-black text-xl uppercase tracking-tighter leading-none">
                  UPCOMING<br />DEADLINES
                </h3>
              </div>

              <div className="flex-1 space-y-10">
                {upcomingDeadlines.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center opacity-20">
                    <p className="text-center text-[10px] font-black uppercase tracking-[0.3em]">Clear Workspace</p>
                  </div>
                ) : (
                  upcomingDeadlines.map((cw) => {
                    const dueDate = parseISO(cw.dueDate);
                    return (
                      <div key={cw.id} className="flex items-start gap-6 group cursor-pointer">
                        <div className="flex flex-col items-center min-w-[45px]">
                          <span className="text-3xl font-black text-primary leading-none">{format(dueDate, 'dd')}</span>
                          <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mt-1">{format(dueDate, 'MMM')}</span>
                        </div>
                        <div className="space-y-1 overflow-hidden">
                          <p className="font-black text-foreground uppercase text-sm leading-tight truncate group-hover:text-primary transition-colors">{cw.title}</p>
                          <p className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest">Due by {format(dueDate, 'hh:mm a')}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <Button 
                variant="ghost" 
                className="w-full h-16 rounded-[1.5rem] border-2 border-dashed border-primary/5 font-black uppercase text-[10px] tracking-[0.2em] text-muted-foreground hover:bg-primary/5 hover:text-primary hover:border-primary/20 transition-all"
                onClick={() => setCurrentView('classwork')}
              >
                View All Classwork
              </Button>
            </Card>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card className="p-10 rounded-[3rem] border-none shadow-2xl bg-primary text-white flex justify-between items-center group cursor-pointer transition-transform active:scale-[0.98]" onClick={() => setCurrentView('view-card')}>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-60 mb-2">Academic Status</p>
              <h4 className="text-2xl sm:text-3xl font-black uppercase tracking-tighter leading-none">View Official Grade Slip</h4>
            </div>
            <div className="h-14 w-14 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-white/20 transition-all shadow-xl">
              <ArrowRight size={28} />
            </div>
          </Card>

          <Card className="p-10 rounded-[3rem] border-none shadow-2xl bg-white flex justify-between items-center group cursor-pointer transition-transform active:scale-[0.98]" onClick={() => setCurrentView('profile')}>
            <div className="flex items-center gap-6">
              <div className="h-16 w-16 rounded-[1.5rem] bg-primary/5 flex items-center justify-center text-primary group-hover:scale-110 transition-transform"><Users size={32} /></div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground mb-2">Identity Registry</p>
                <h4 className="text-2xl sm:text-3xl font-black uppercase tracking-tighter text-foreground leading-none">Digital ID & Profile</h4>
              </div>
            </div>
            <div className="h-14 w-14 rounded-full bg-primary/5 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-all shadow-lg border border-primary/5">
              <ArrowRight size={28} />
            </div>
          </Card>
        </div>
      </div>
    );
  };

  const renderContent = () => {
    switch (currentView) {
      case 'home': return renderHome();
      case 'subjects': return <MySubjects />;
      case 'make-request': return <MakeRequest />;
      case 'my-requests': return <MyRequests />;
      case 'my-sessions': return <MySessions />;
      case 'enroll': return <EnrollSubject />;
      case 'library': return <Library />;
      case 'classwork': return <Classwork />;
      case 'view-card': return <GradeSlip />;
      case 'profile': return <ProfileView onBack={() => setCurrentView('home')} />;
      default: return renderHome();
    }
  };

  return (
    <Layout currentView={currentView} onNavigate={setCurrentView}>
      <div className="h-full pt-4">{renderContent()}</div>
    </Layout>
  );
}

interface TodayClass {
  name: string;
  time: string;
  teacher: string;
  type: 'class' | 'lab';
  status: 'ongoing' | 'upcoming' | 'ended';
}
