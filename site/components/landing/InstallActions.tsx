// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Galyarder Labs
'use client';

import {useState} from 'react';
import {INSTALL_COMMAND} from '../../lib/release.server';

export function InstallActions() {
  const [status, setStatus] = useState('');

  const copy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(INSTALL_COMMAND);
      setStatus('Copied. Paste it in your terminal — this page does not install anything.');
    } catch {
      setStatus('Copy failed here. Select the command above and copy it by hand.');
    }
  };

  return (
    <div>
      <div className="lp-command">
        <code tabIndex={0}>$ {INSTALL_COMMAND}</code>
        <button type="button" className="lp-copy-btn" data-landing-id="L125" onClick={copy}>
          Copy
        </button>
      </div>
      <p className="lp-copy-status" role="status" aria-live="polite">{status}</p>
    </div>
  );
}
