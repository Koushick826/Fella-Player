import React, { useState, useEffect, useCallback } from 'react';
import AudioStudioView from './AudioStudioView';

export default function SettingsView() {
  const fella = (window as any).fellaAPI;
  const [resumeOnStartup, setResumeOnStartup] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    if (!fella?.getSetting) return;
    try {
      const val = await fella.getSetting('resume_on_startup');
      setResumeOnStartup(val !== '0' && val !== 'false');
    } catch (e) {
      // default to true
    }
  }, [fella]);

  const saveSetting = useCallback(async (key: string, value: string) => {
    if (!fella?.setSetting) return;
    setSaving(true);
    try {
      await fella.setSetting(key, value);
    } catch (e) {
      console.error('Failed to save setting', e);
    } finally {
      setSaving(false);
    }
  }, [fella]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  return (
    <div style={{ padding: 24, color: '#eaeaea', height: '100%', overflowY: 'auto' }}>
      <h2 style={{ fontSize: 20, margin: '0 0 16px 0', color: '#fff' }}>Settings</h2>

      <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 10, padding: 16 }}>
        <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, color: '#6b7280', marginBottom: 12 }}>General</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
          <span style={{ color: '#cbd5e1' }}>Resume last session on startup</span>
          <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              checked={resumeOnStartup}
              onChange={(e) => {
                setResumeOnStartup(e.target.checked);
                saveSetting('resume_on_startup', e.target.checked ? '1' : '0');
              }}
              style={{ accentColor: '#3b82f6' }}
            />
            <span style={{ fontSize: 12, color: '#9ca3af' }}>{resumeOnStartup ? 'Enabled' : 'Disabled'}</span>
          </label>
        </div>
        <div style={{ padding: '8px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11, color: saving ? '#f472b6' : '#9ca3af' }}>
          <span>Status</span>
          <span>{saving ? 'Saving…' : 'Saved'}</span>
        </div>
      </div>

      <div style={{ marginTop: 16, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 10, padding: 16 }}>
        <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, color: '#6b7280', marginBottom: 12 }}>About</div>
        <div style={{ color: '#9ca3af', fontSize: 12 }}>Fella Player · Phase 1 MVP</div>
        <div style={{ color: '#9ca3af', fontSize: 12, marginTop: 4 }}>Local-first music player · Electron · React · SQLite</div>
        <div style={{ color: '#9ca3af', fontSize: 12, marginTop: 4 }}>Unsigned build — see release notes</div>
      </div>

      <div style={{ marginTop: 16, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 10, padding: 16 }}>
        <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, color: '#6b7280', marginBottom: 12 }}>Audio Studio</div>
        <AudioStudioView />
      </div>
    </div>
  );
}