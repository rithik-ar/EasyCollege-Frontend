// If the new look can't load or breaks, the student still gets to their attendance: try again, or the old look.
import React from 'react';
import './LookPrompts.css';

class LookBoundary extends React.Component {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    componentDidCatch(error) {
        console.error('The new look stopped working:', error);
        this.props.onBroken?.();
    }

    render() {
        if (!this.state.failed) return this.props.children;
        return (
            <div className="lk-broken" role="alert">
                <h1>Something broke on our side</h1>
                <p>Your data is fine. Try again, or carry on in the old look.</p>
                <div className="lk-actions">
                    <button type="button" className="lk-main" onClick={() => window.location.reload()}>Try again</button>
                    <button type="button" className="lk-quiet" onClick={this.props.onOldLook}>Old look</button>
                </div>
            </div>
        );
    }
}

export default LookBoundary;
