// Signing in: the campus is dark until it's yours. After logging out it is still the one that was left, with the last
// lights going off, and a goodbye before the form.
import React, { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import Segmented from '../ui/Segmented';
import Stage from '../ui/Stage';
import { post } from '../data/api';
import { useNow } from '../data/clock';
import { useMedia } from '../ui/useMedia';
import { useSceneView } from './SceneContext';

const WHO = [{ value: 'S', label: 'Student' }, { value: 'P', label: 'Parent' }];

function Login({ onSignedIn, desktop, farewell }) {
    const location = useLocation();
    const now = useNow();
    const [type, setType] = useState('S');
    const [roll, setRoll] = useState('');
    const [password, setPassword] = useState('');
    const [visible, setVisible] = useState(false);
    const [error, setError] = useState(location.state?.error || '');
    const [isLoading, setIsLoading] = useState(false);

    // a phone on its side: the form beside the campus instead of under it
    const beside = useMedia('(max-height: 479px) and (min-width: 600px)');
    const minutes = now.getHours() * 60 + now.getMinutes();
    useSceneView(useMemo(() => ({
        key: 'login', shot: 'street', buildings: [], labels: null, line: null, semesters: [], next: null, look: 0.3,
        lights: false, busy: isLoading, minutes, calm: false
    }), [isLoading, minutes]));

    const submit = async (event) => {
        event.preventDefault();
        if (isLoading) return;
        setError('');
        setIsLoading(true);
        const { ok, status, data } = await post('login', { roll_number: roll.toUpperCase().trim(), password, login_type: type });
        if (ok && data?.success) {
            onSignedIn(data, type);
            return;
        }
        setIsLoading(false);
        if (status === 401) setError("eCampus didn't accept that. Check your roll number and password.");
        else setError(data?.error || "Couldn't sign you in. Please try again.");
    };
    return (
        <>
            {farewell && <div className="cp-head is-farewell" role="status"><small>Logging out</small><h1>See you, {farewell}</h1></div>}
            <div className={farewell ? 'cp-head is-login is-after' : 'cp-head is-login'} data-head=""><small>Sign in with eCampus</small><h1>EasyCollege</h1></div>
            <div className={farewell ? 'cp-login is-after' : 'cp-login'} data-page="login">
                <Stage inset={desktop ? 460 : beside ? 390 : undefined} />
                <form onSubmit={submit}>
                    <Segmented label="Who is signing in" options={WHO} value={type} onChange={setType} className="is-wide" />
                    <label className="cp-field"><span>Roll number</span>
                        <input value={roll} onChange={event => setRoll(event.target.value)} autoComplete="username" autoCapitalize="characters" autoCorrect="off" spellCheck="false" required />
                    </label>
                    <div className="cp-field">
                        <label htmlFor="cp-password"><span>eCampus password</span></label>
                        <input id="cp-password" type={visible ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required />
                        <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeOff /> : <Eye />}</button>
                    </div>
                    <div className={error ? 'cp-fold is-open' : 'cp-fold'}><div><p className="cp-error" role="alert">{error}</p></div></div>
                    <button type="submit" className="cp-button is-main is-big" disabled={isLoading}>{isLoading ? 'Signing in…' : 'Sign in'}</button>
                </form>
            </div>
        </>
    );
}

export default Login;
