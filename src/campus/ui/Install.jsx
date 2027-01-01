// Putting EasyCollege on the home screen: one button where the phone allows it, the steps where it doesn't.
import React from 'react';
import { EllipsisVertical, Share, SquarePlus } from 'lucide-react';
import { installDone, openInstallBox, useInstallWay } from '../../look/install';

export function Install({ onClose, toast }) {
    const way = useInstallWay();
    const install = async () => {
        const isYes = await openInstallBox();
        if (isYes) {
            installDone();
            toast("It's on its way to your home screen.");
        }
        onClose();
    };
    const understood = () => {
        installDone();
        onClose();
    };

    if (way === 'button') {
        return (
            <>
                <p>One tap to open, and no browser bars in the way.</p>
                <div className="cp-actions">
                    <button type="button" className="cp-button is-main is-big" onClick={install}>Install</button>
                    <button type="button" className="cp-button is-big" onClick={onClose}>Not now</button>
                </div>
            </>
        );
    }
    if (way === 'inside') {
        return (
            <>
                <p>You're reading this inside another app, and it can't be installed from here. Open EasyCollege in your browser first.</p>
                <div className="cp-actions"><button type="button" className="cp-button is-main is-big" onClick={onClose}>Okay</button></div>
            </>
        );
    }
    if (way === 'iphone') {
        return (
            <>
                <p>One tap to open, and no browser bars in the way.</p>
                <ol className="cp-steps">
                    <li><i><Share /></i><span>Press <b>Share</b> in your browser<small>It may be behind the ⋯ button</small></span></li>
                    <li><i><SquarePlus /></i><span>Pick <b>Add to Home Screen</b><small>Scroll down a little if you don't see it</small></span></li>
                    <li><i className="is-icon"><img src="/icon-192.png" alt="" /></i><span>Press <b>Add</b>, then open it from there<small>You'll sign in once more there, that's all</small></span></li>
                </ol>
                <div className="cp-actions">
                    <button type="button" className="cp-button is-main is-big" onClick={understood}>Got it</button>
                    <button type="button" className="cp-button is-big" onClick={onClose}>Not now</button>
                </div>
            </>
        );
    }
    return (
        <ol className="cp-steps">
            <li><i><EllipsisVertical /></i><span>Open your browser's menu</span></li>
            <li><i><SquarePlus /></i><span>Pick <b>Install app</b> or <b>Add to Home screen</b></span></li>
        </ol>
    );
}

export default Install;
