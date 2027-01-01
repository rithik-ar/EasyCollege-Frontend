import React from 'react';
import { ChevronRight } from 'lucide-react';
import Grading from './Grading';
import { useFastMode } from './useFastMode';
import { useOverlay } from './OverlayContext';

const CONTACT = 'https://mail.google.com/mail/u/0/?view=cm&to=23z362@psgtech.ac.in&su=Contact%20from%20Easy%20College&body=Hello,%0D%0A%0D%0AI\'m%20contacting%20you%20regarding%20Easy%20College.%0D%0A%0D%0ARegards,%0D%0A[Your%20Name]';

// The same list everywhere: in the room on a phone, in a menu on a desktop
function ProfileMenu({ canInstall, calm, onCalm, onOldLook, onLogout }) {
    const [fastMode, flipFastMode] = useFastMode();
    const { open } = useOverlay();
    const link = (name, label, whole) => <button type="button" className="cp-setting" aria-label={whole} onClick={() => open(name)}><span>{label}</span><ChevronRight /></button>;
    return (
        <>
            <button type="button" className="cp-setting" role="switch" aria-checked={fastMode} onClick={flipFastMode}>
                <span>Fast Mode<small>Keeps a copy, so pages open faster</small></span><i className="cp-switch is-fast" />
            </button>
            <Grading />
            <button type="button" className="cp-setting" role="switch" aria-checked={calm} onClick={() => onCalm(!calm)}>
                <span>Less motion<small>A simpler campus, easier on your battery</small></span><i className="cp-switch" />
            </button>
            <div className="cp-links">
                <button type="button" className="cp-setting" onClick={onOldLook}><span>Back to the old look</span></button>
                {canInstall ? link('install', 'Install the app') : link('form', 'Feedback form', 'Automated feedback form')}
                {link('tell', 'Tell us something')}
                {link('how', 'How bunks count')}
                <a className="cp-setting" href={CONTACT} target="_blank" rel="noopener noreferrer"><span>Contact us</span><ChevronRight /></a>
                {link('about', 'About EasyCollege')}
            </div>
            <button type="button" className="cp-setting is-out" onClick={onLogout}><span>Log out</span></button>
        </>
    );
}

export default ProfileMenu;
