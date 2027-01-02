import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { BrowserRouter as Router, Navigate, Routes, Route, useLocation, useNavigate } from 'react-router-dom';

// Layout and Authentication
import Navbar from './components/Navbar';
import PrivateRoute from './components/PrivateRoute';
import GoogleAnalyticsTracker from './components/GoogleAnalyticsTracker';
import LookPrompts from './look/LookPrompts';
import LookBoundary from './look/LookBoundary';
import { applySettings, setLook, useCanSwitch, useLook } from './look/look';
import { currentWay, loadCampus, useCampus } from './look/enter';
import { loadSettings } from './utils/settings';


// Page Components
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Attendance from './pages/Attendance';
import Gpa from './pages/Gpa';
import Cgpa from './pages/Cgpa';
import Feedback from './pages/Feedback';
import About from './pages/About';
import Admin from './pages/Admin';
import Internals from './pages/Internals';
import AimlDashboard from './pages/AimlDashboard';
import NotFound from './pages/NotFound';

// The admin console has its own chrome; the student navbar (and its Fast Mode sync) never mounts there
function SiteNavbar() {
    const { pathname } = useLocation();
    return pathname.startsWith('/admin') ? null : <Navbar />;
}

const HOME = '/dashboard';
const VEIL = 250; // how long the screen takes to go dark between looks, as in LookPrompts.css
const IDLE = 1500; // once the page has settled, before the new look is fetched in case it's pressed

function Campus(props) {
    const { App: CampusApp, error } = useCampus();
    useEffect(() => { loadCampus().catch(() => { /* thrown below */ }); }, []);
    if (error) throw error; // LookBoundary explains
    return CampusApp ? <CampusApp {...props} /> : null;
}

// location: the page it shows, which isn't the address anymore once the student is on the way into the new look
function CurrentLook({ location }) {
    return (
        <>
            <SiteNavbar />
            <main className="container">
                <Routes location={location}>
                    {/* Public Route */}
                    <Route path="/" element={<Login />} />

                    {/* Private Routes */}
                    <Route path="/dashboard" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
                    <Route path="/attendance" element={<PrivateRoute><Attendance /></PrivateRoute>} />
                    <Route path="/gpa" element={<PrivateRoute><Gpa /></PrivateRoute>} />
                    <Route path="/cgpa" element={<PrivateRoute><Cgpa /></PrivateRoute>} />
                    <Route path="/internals" element={<PrivateRoute><Internals /></PrivateRoute>} />
                    <Route path="/feedback" element={<PrivateRoute><Feedback /></PrivateRoute>} />
                    <Route path="/admin" element={<Admin />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/aiml-dashboard" element={<AimlDashboard />} />

                    {/* Pages only the new look has, e.g. from a shared link */}
                    <Route path="/timetable" element={<Navigate to="/dashboard" replace />} />
                    <Route path="/profile" element={<Navigate to="/dashboard" replace />} />

                    {/* 404 Route */}
                    <Route path="*" element={<NotFound />} />
                </Routes>
            </main>
        </>
    );
}

// Picks the look, and asks the account which one it is whenever someone is signed in
function Site() {
    const location = useLocation();
    const { pathname } = location;
    const navigate = useNavigate();
    const look = useLook();
    const token = localStorage.getItem('auth_token');
    const hasLooks = !pathname.startsWith('/admin') && pathname !== '/aiml-dashboard';

    const [shown, setShown] = useState(look);
    const isChanging = shown !== look;
    // What was pressed opens into the new look over the current page, which stays until then. The button on the new home
    // page closes it again the same way, over the current page that is there from the start
    const way = isChanging && currentWay()?.to === look ? currentWay() : null;
    // The new look always opens on its home page, from whichever page it was pressed. That one stays behind it until then
    const isComing = isChanging && look === 'new';
    const isElsewhere = isComing && pathname !== HOME;
    useLayoutEffect(() => { if (isElsewhere) navigate(HOME, { replace: true }); }, [isElsewhere, navigate]);
    const page = useRef(location);
    if (!isComing) page.current = location;
    const arrive = useCallback(() => {
        const last = currentWay();
        flushSync(() => setShown(last?.to || 'new'));
        last?.end();
    }, []);
    // Otherwise the screen goes dark, the looks change places, and the light comes back
    useEffect(() => {
        if (!isChanging || way) return undefined;
        let wanted = true;
        const ready = look === 'new' ? loadCampus().catch(() => { /* LookBoundary explains */ }) : null;
        Promise.all([ready, new Promise(done => { setTimeout(done, VEIL); })]).then(() => { if (wanted) setShown(look); });
        return () => { wanted = false; };
    }, [isChanging, look, way]);

    const canSwitch = useCanSwitch();
    useEffect(() => {
        if (!canSwitch || shown === 'new') return undefined;
        const timer = setTimeout(() => { loadCampus().catch(() => { /* asked for again when it's pressed */ }); }, IDLE);
        return () => clearTimeout(timer);
    }, [canSwitch, shown]);

    useEffect(() => {
        if (!token || !hasLooks) return;
        loadSettings().then(({ ok, data }) => { if (ok) applySettings(data); }).catch(() => { /* keep this browser's look */ });
    }, [token, hasLooks]);

    if (!hasLooks) return <CurrentLook location={location} />;
    return (
        <>
            {(shown === 'old' || way?.to === 'old') && <CurrentLook location={page.current} />}
            {(shown === 'new' || way) && !isElsewhere && (
                <LookBoundary onOldLook={() => setLook('old')} onBroken={() => setTimeout(arrive)}><Campus way={way} onArrived={arrive} /></LookBoundary>
            )}
            <div className={isChanging && !way ? 'lk-veil is-on' : 'lk-veil'} />
            {token && <LookPrompts look={isChanging ? null : shown} />}
        </>
    );
}

function App() {
    return (
        <Router>
            <GoogleAnalyticsTracker />
            <Site />
        </Router>
    );
}

export default App;