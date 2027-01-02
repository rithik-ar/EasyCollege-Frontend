// The new look. One campus stands behind the sign-in page and every page after it.
import React, { useCallback, useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import SceneHost from './shell/SceneHost';
import Shell from './shell/Shell';
import Login from './shell/Login';
import StudentProvider from './data/StudentProvider';
import { forgetStudent } from './data/memory';
import { useMedia } from './ui/useMedia';
import { goBack } from '../look/enter';
import { setLook, useLookPrompt } from '../look/look';
import { setNewLookManifest } from '../look/install';
import { clearSession } from '../utils/session';
import './styles/base.css';
import './styles/phone.css';
import './styles/desktop.css';

const GOODBYE = 1900; // ms until the sign-in page is all there; its own steps are in base.css (.is-farewell)
const SETTLES = 1300; // ms after the campus stands: its lights are on and it has been looked at, now the tips may come

// way, onArrived: coming from the current look, or going back to it, see look/enter.js
function CampusApp({ way, onArrived }) {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const prompt = useLookPrompt();
    // Wide enough and tall enough for desktop layouts; a phone on its side keeps the phone ones
    const desktop = useMedia('(min-width: 1000px) and (min-height: 520px)');
    const [, setSession] = useState(0);
    useEffect(setNewLookManifest, []);
    const [arriving, setArriving] = useState(false);
    const leaving = way?.to === 'old' ? way : null;
    const [entering, setEntering] = useState(Boolean(way));
    const arrived = useCallback(() => {
        onArrived();
        setTimeout(() => setEntering(false), SETTLES);
    }, [onArrived]);
    const token = localStorage.getItem('auth_token');
    const signedIn = Boolean(token && localStorage.getItem('user'));

    const signIn = useCallback((data, type) => {
        localStorage.setItem('user', JSON.stringify(data.user));
        localStorage.setItem('auth_token', data.auth_token);
        setSession(count => count + 1);
        setArriving(true);
        setTimeout(() => setArriving(false), 1500);
        navigate('/dashboard', { replace: true });
        if (type === 'P') setLook('old', { quiet: true }); // the new look is for students only for now
    }, [navigate]);
    const [farewell, setFarewell] = useState(null); // whom the sign-in page says goodbye to first
    const logOut = useCallback((name) => {
        forgetStudent();
        clearSession();
        setFarewell(name);
        setTimeout(() => setFarewell(null), GOODBYE);
        setSession(count => count + 1);
        navigate('/', { replace: true });
    }, [navigate]);
    const oldLook = useCallback(() => {
        forgetStudent();
        navigate('/dashboard', { replace: true }); // pages like the timetable only exist in the new look
        setLook('old');
    }, [navigate]);

    return (
        <SceneHost desktop={desktop} className={arriving ? 'is-arriving' : entering ? 'is-entering' : ''} way={leaving ? null : way} back={leaving} onArrived={leaving ? onArrived : arrived}>
            {signedIn ? (
                <StudentProvider key={token}>
                    <Shell desktop={desktop} onLogout={logOut} onOldLook={oldLook} onGoBack={goBack} promptOpen={Boolean(prompt) || entering || Boolean(leaving)} />
                </StudentProvider>
            ) : pathname === '/' ? <Login desktop={desktop} onSignedIn={signIn} farewell={farewell} /> : <Navigate to="/" replace />}
        </SceneHost>
    );
}

export default CampusApp;
