// The short texts behind the profile's links.
import React, { useState } from 'react';
import Segmented from './Segmented';
import { post } from '../data/api';

const FORM_URL = 'https://autofeedback.streamlit.app/';

export function HowBunksCount() {
    return (
        <>
            <p>Each building is one course, and it stands as tall as your attendance. A roof above the 75% line is safe. A dashed outline shows where it really is while you try things.</p>
            <p>Stay at 75% and you're safe. Your bunks left are the classes you can miss before you drop under it.</p>
            <p>With medical leave or an exemption, 75% including those hours is enough, as long as you were in at least 65% of classes. That's what "with exemption" shows.</p>
            <p>We use the same rounded percentages that eCampus shows.</p>
        </>
    );
}

export function FeedbackForm({ onClose }) {
    return (
        <>
            <p>Fills in the college's feedback forms for you, whenever one comes up. It opens in a new tab.</p>
            <a className="cp-button is-main is-big" href={FORM_URL} target="_blank" rel="noopener noreferrer" onClick={onClose}>Open the form</a>
        </>
    );
}

const KINDS = [{ value: 'Feature Request', label: 'Idea' }, { value: 'Bug Report', label: 'Problem' }, { value: 'General Feedback', label: 'Other' }];

export function TellUs({ onClose, toast }) {
    const [kind, setKind] = useState(KINDS[0].value);
    const [message, setMessage] = useState('');
    const [state, setState] = useState('');
    const send = async () => {
        setState('sending');
        const { ok } = await post('submit-feedback', { type: kind, message });
        if (!ok) return setState('failed');
        onClose();
        return toast("Thanks, that's sent.");
    };
    return (
        <>
            <Segmented label="What is it about" options={KINDS} value={kind} onChange={setKind} />
            <textarea className="cp-textarea" aria-label="Your message" placeholder="What would make this better?" maxLength={4000}
                value={message} onChange={event => setMessage(event.target.value)} />
            {state === 'failed' && <p className="cp-stale" role="alert">That didn't send. Please try again.</p>}
            <button type="button" className="cp-button is-main is-big" disabled={!message.trim() || state === 'sending'} onClick={send}>
                {state === 'sending' ? 'Sending…' : 'Send'}
            </button>
        </>
    );
}
