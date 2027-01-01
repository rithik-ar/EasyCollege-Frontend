import React from 'react';
import useAdminFetch from './useAdminFetch';
import { CountUp, Panel, PanelState, Skeleton } from './AdminParts';
import { LOOK_PAGES, LOOK_RATINGS, percent } from './format';

// How the new look is doing: who took it up, who went back, and what they said.
function NewLook({ token, onExpired }) {
    const look = useAdminFetch('/api/admin/look', token, onExpired);
    const s = look.data;
    const answers = s ? Object.values(s.ratings).reduce((sum, n) => sum + n, 0) : 0;
    const pages = s ? Object.entries(s.pages).filter(([key, count]) => key !== 'none' && count > 0).sort((a, b) => b[1] - a[1]) : [];

    return (
        <Panel title="New look" meta={s ? `${answers} answer${answers === 1 ? '' : 's'}` : ''}>
            <PanelState isLoading={look.isLoading} error={look.error} hasData={!!s} onRetry={look.reload} skeleton={<Skeleton kind="kpis" count={4} />} />
            {s && (
                <>
                    <dl className="adm-kpis">
                        <div><dt>Offered</dt><dd><CountUp value={s.offered} /></dd></div>
                        <div><dt>Switched</dt><dd><CountUp value={s.switched} /><small> {percent(s.switched, s.offered)}%</small></dd></div>
                        <div><dt>Using it now</dt><dd><CountUp value={s.using} /></dd></div>
                        <div><dt>Went back</dt><dd><CountUp value={s.went_back} /><small> {percent(s.went_back, s.switched)}%</small></dd></div>
                        {LOOK_RATINGS.map(({ key, label }) => (
                            <div key={key}><dt>{label}</dt><dd><CountUp value={s.ratings[key] || 0} /><small> {percent(s.ratings[key] || 0, answers)}%</small></dd></div>
                        ))}
                    </dl>
                    <p className="adm-footnote">
                        {pages.length ? `Needs work: ${pages.map(([key, count]) => `${LOOK_PAGES[key]} ${count}`).join(', ')}.` : 'No page has been picked as needing work yet.'}
                    </p>
                </>
            )}
        </Panel>
    );
}

export default NewLook;
