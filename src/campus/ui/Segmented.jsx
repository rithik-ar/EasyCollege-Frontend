import React from 'react';

// options: [{ value, label, icon }]
// The highlight slides to the picked one; with nothing picked yet there is none.
function Segmented({ label, options, value, onChange, className = '' }) {
    const at = options.findIndex(option => option.value === value);
    return (
        <div className={`cp-segmented ${className}`} role="group" aria-label={label} style={{ '--n': options.length, '--at': Math.max(0, at) }}>
            <i className={at < 0 ? 'is-none' : undefined} />
            {options.map(option => (
                <button type="button" key={option.value} aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
                    {option.icon}{option.label}
                </button>
            ))}
        </div>
    );
}

export default Segmented;
