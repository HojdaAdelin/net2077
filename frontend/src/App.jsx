import Uncover from './pages/Uncover';
import { useEffect, useLayoutEffect } from 'react';
import terminalBadgeFiles from 'virtual:terminal-badges';
import StreakChain from './pages/StreakChain';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Esp32 from './pages/Esp32';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { MessageProvider } from './context/MessageContext';
import { ConfirmProvider } from './context/ConfirmContext';
import { InboxProvider } from './context/InboxContext';
import { SeasonPassProvider } from './context/SeasonPassContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import SupportButton from './components/SupportButton';
import WhatsNewCard from './components/WhatsNewCard';
import Home from './pages/Home';
import PracticeHub from './pages/PracticeHub';
import Quiz from './pages/Quiz';
import Question from './pages/Question';
import ExamSelection from './pages/ExamSelection';
import Resurse from './pages/Resurse';
import RoadmapDetail from './pages/RoadmapDetail';
import LessonView from './pages/LessonView';
import Progress from './pages/Progress';
import Login from './pages/Login';
import ResetPassword from './pages/ResetPassword';
import Register from './pages/Register';
import Terms from './pages/Terms';
import Onboarding from './pages/Onboarding';
import Updates from './pages/Updates';
import RootDashboard from './pages/RootDashboard';
import Leaderboard from './pages/Leaderboard';
import Lab from './pages/Lab';
import Terminal from './pages/Terminal';
import NetworkLab from './pages/NetworkLab';
import NetworkCourse from './pages/NetworkCourse';
import NetworkProblems, { NetworkProblem } from './pages/NetworkProblems';
import IS from './pages/IS';
import Profile from './pages/Profile';
import Forum from './pages/Forum';
import Events from './pages/Events';
import EventDetail from './pages/EventDetail';
import EventEditor from './pages/EventEditor';
import EventCompete from './pages/EventCompete';
import Arena from './pages/Arena';
import ArenaPlay from './pages/ArenaPlay';
import ArenaMatch from './pages/ArenaMatch';
import ArenaWaiting from './pages/ArenaWaiting';
import Shop from './pages/Shop';
import Scripts from './pages/Scripts';
import ScriptingProblems from './pages/ScriptingProblems';
import Season from './pages/Season';
import LinuxStartTest from './pages/LinuxStartTest';
import './styles/global.css';

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useLayoutEffect(() => {
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = previousRestoration;
    };
  }, []);

  useLayoutEffect(() => {
    if (!hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, hash]);

  return null;
}

export default function App() {
  useEffect(() => {
    terminalBadgeFiles.forEach(file => {
      const image = new Image();
      image.fetchPriority = 'low';
      image.src = `/${encodeURIComponent(file)}`;
    });
  }, []);

  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <SeasonPassProvider>
          <InboxProvider>
            <MessageProvider>
              <ConfirmProvider>
                <BrowserRouter>
                  <ScrollToTop />
                  <Navbar />
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/linux" element={<PracticeHub key="linux" track="linux" />} />
                  <Route path="/network" element={<PracticeHub key="network" track="network" />} />
                  <Route path="/practice/uncover/:category" element={<Uncover />} />
                  <Route path="/practice/streak-chain/:category" element={<StreakChain />} />
                  <Route path="/practice/:type/:mode" element={<Quiz />} />
                  <Route path="/question/:questionId" element={<Question />} />
                  <Route path="/exam-selection" element={<ExamSelection />} />
                  <Route path="/exam/:examId" element={<Quiz isExam={true} />} />
                  <Route path="/learn" element={<Resurse />} />
                  <Route path="/learn/roadmap/:roadmapId" element={<RoadmapDetail />} />
                  <Route path="/learn/lesson/:lessonId" element={<LessonView />} />
                  <Route path="/progress" element={<Progress />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/onboarding" element={<Onboarding />} />
                  <Route path="/updates" element={<Updates />} />
                  <Route path="/usage" element={<RootDashboard />} />
                  <Route path="/leaderboard" element={<Leaderboard />} />
                  <Route path="/leaderboard/:tab" element={<Leaderboard />} />
                  <Route path="/lab" element={<Lab />} />
                  <Route path="/terminal" element={<Terminal />} />
                  <Route path="/network-lab" element={<NetworkLab />} />
                  <Route path="/esp32" element={<Esp32 />} />
                  <Route path="/esp32/admin" element={<Esp32 admin />} />
                  <Route path="/esp32/admin/courses/new" element={<Esp32 admin creating />} />
                  <Route path="/esp32/admin/:slug" element={<Esp32 admin />} />
                  <Route path="/esp32/:slug" element={<Esp32 />} />
                  <Route path="/esp32/:slug/:lessonId" element={<Esp32 />} />
                  <Route path="/network-lab/course" element={<NetworkCourse />} />
                  <Route path="/network-lab/problems" element={<NetworkProblems />} />
                  <Route path="/network-lab/problems/:problemId" element={<NetworkProblem />} />
                  <Route path="/is" element={<IS />} />
                  <Route path="/forum" element={<Forum />} />
                  <Route path="/events" element={<Events />} />
                  <Route path="/events/new" element={<EventEditor />} />
                  <Route path="/events/:id/edit" element={<EventEditor />} />
                  <Route path="/events/:id/compete" element={<EventCompete />} />
                  <Route path="/events/:id" element={<EventDetail />} />
                  <Route path="/forum/:zoneId/:itemId" element={<Forum />} />
                  <Route path="/forum/topic/:topicId" element={<Forum />} />
                  <Route path="/arena" element={<Arena />} />
                  <Route path="/arena/play" element={<ArenaPlay />} />
                  <Route path="/arena/waiting/:matchId" element={<ArenaWaiting />} />
                  <Route path="/arena/match/:matchId" element={<ArenaMatch />} />
                  <Route path="/shop" element={<Shop />} />
                  <Route path="/scripts" element={<Scripts />} />
                  <Route path="/scripting/problems" element={<ScriptingProblems />} />
                  <Route path="/linux-start-test" element={<LinuxStartTest />} />
                  <Route path="/season" element={<Season />} />
                  <Route path="/profile/:username" element={<Profile />} />
                  <Route path="/terms" element={<Terms />} />
                </Routes>
                <Footer />
                <SupportButton />
                <WhatsNewCard />
              </BrowserRouter>
            </ConfirmProvider>
          </MessageProvider>
          </InboxProvider>
          </SeasonPassProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
