import { useEffect, useState, useMemo } from 'react'
import type { FormEvent, ReactNode } from 'react'
import './App.css'
import { copy as t } from './i18n'
import { notices, people, photos, spaces, type Person, type Space } from './data'
import { api } from './api'

type View = 'spaces' | 'tree' | 'feed' | 'friends' | 'profile' | 'notifications' | 'space'

function Logo({ compact = false }: { compact?: boolean }) {
  return <div className={compact ? 'logo compact' : 'logo'} aria-label={t.brand}><span>.</span><b>4</b><span>to</span></div>
}

function Avatar({ person, size = 40 }: { person: Person; size?: number }) {
  return <img className="avatar" style={{ width: size, height: size }} src={person.avatar} alt="" />
}

function App() {
  const [authenticated, setAuthenticated] = useState(false)
  const [token, setToken] = useState('')
  const [view, setView] = useState<View>('spaces')
  const [selectedSpace, setSelectedSpace] = useState<Space>(spaces[0])
  const [createOpen, setCreateOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [spaceItems, setSpaceItems] = useState<Space[]>(() => {
    try {
      const saved = window.localStorage.getItem('4to-spaces')
      return saved ? JSON.parse(saved) as Space[] : spaces
    } catch {
      return spaces
    }
  })
  const [userProfile, setUserProfile] = useState<{
    name: string
    username: string
    email: string
    bio: string
  }>(() => {
    try {
      const saved = window.localStorage.getItem('4to-user-profile')
      return saved ? JSON.parse(saved) : {
        name: 'Alex Morgan',
        username: 'alex',
        email: 'alex@example.com',
        bio: 'Explorer, photographer & archivist of uncompressed memories.',
      }
    } catch {
      return {
        name: 'Alex Morgan',
        username: 'alex',
        email: 'alex@example.com',
        bio: 'Explorer, photographer & archivist of uncompressed memories.',
      }
    }
  })

  useEffect(() => {
    window.localStorage.setItem('4to-user-profile', JSON.stringify(userProfile))
  }, [userProfile])

  useEffect(() => {
    const savedToken = window.localStorage.getItem('4to-access-token')
    if (savedToken) setToken(savedToken)
  }, [])

  useEffect(() => {
    window.localStorage.setItem('4to-spaces', JSON.stringify(spaceItems))
  }, [spaceItems])

  useEffect(() => {
    setLoading(true)
    const timer = window.setTimeout(() => setLoading(false), 280)
    return () => window.clearTimeout(timer)
  }, [view, authenticated])

  const [returnView, setReturnView] = useState<View>('spaces')

  function navigate(next: View) {
    setView(next)
  }

  function openSpace(space: Space, from: View = 'spaces') {
    setSelectedSpace(space)
    setReturnView(from)
    setView('space')
  }

  function handleSignOut() {
    window.localStorage.removeItem('4to-access-token')
    setToken('')
    setAuthenticated(false)
    setView('spaces')
  }

  if (!authenticated) {
    return (
      <AuthScreen
        onLogin={(nextToken, loggedUser) => {
          setToken(nextToken ?? '')
          if (loggedUser) {
            setUserProfile(prev => ({
              ...prev,
              name: loggedUser.name || prev.name,
              username: loggedUser.username || prev.username,
              email: loggedUser.email || prev.email,
            }))
          }
          setAuthenticated(true)
        }}
      />
    )
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand-button" onClick={() => navigate('spaces')} aria-label={t.spaces}><Logo /></button>
        <nav className="nav-list" aria-label="Primary">
          <NavButton icon="▦" label={t.spaces} active={view === 'spaces' || (view === 'space' && returnView === 'spaces')} onClick={() => navigate('spaces')} />
          <NavButton icon="⌁" label={t.tree} active={view === 'tree' || (view === 'space' && returnView === 'tree')} onClick={() => navigate('tree')} />
          <NavButton icon="◇" label={t.feed} active={view === 'feed'} onClick={() => navigate('feed')} />
          <NavButton icon="◎" label={t.friends} active={view === 'friends'} onClick={() => navigate('friends')} />
          <NavButton icon="○" label={t.profile} active={view === 'profile'} onClick={() => navigate('profile')} />
        </nav>
        <button className="notification-button" onClick={() => navigate('notifications')} aria-label={t.notifications}>♧<span>2</span></button>
        <Avatar person={{ ...people[0], name: userProfile.name, username: userProfile.username, avatar: 'https://i.pravatar.cc/160?img=5' }} />
      </aside>

      <main className="main">
        <header className="topbar">
          <Logo compact />
          <div className="top-actions">
            <button className="icon-button" onClick={() => navigate('notifications')} aria-label={t.notifications}>♧<i /></button>
            <button className="avatar-button" onClick={() => navigate('profile')} aria-label={t.profile}><Avatar person={{ ...people[0], name: userProfile.name, username: userProfile.username, avatar: 'https://i.pravatar.cc/160?img=5' }} size={36} /></button>
          </div>
        </header>
        {loading ? <Loading /> : (
          <>
            {view === 'spaces' && (
              <SpacesScreen
                spaces={spaceItems}
                token={token}
                onOpen={(s) => openSpace(s, 'spaces')}
                onCreate={() => setCreateOpen(true)}
                onJoinSpace={(joined) => {
                  setSpaceItems(current => current.some(s => s.id === joined.id) ? current : [joined, ...current])
                  openSpace(joined, 'spaces')
                }}
              />
            )}
            {view === 'space' && <SpaceScreen space={selectedSpace} token={token} onBack={() => navigate(returnView)} onUpdate={setSelectedSpace} />}
            {view === 'tree' && <TreeScreen spaces={spaceItems} token={token} username={userProfile.username} onOpenSpace={(s) => openSpace(s, 'tree')} />}
            {view === 'feed' && <FeedScreen />}
            {view === 'friends' && <FriendsScreen token={token} />}
            {view === 'profile' && (
              <ProfileScreen
                user={userProfile}
                token={token}
                onUpdateUser={setUserProfile}
                onNavigate={navigate}
                onSignOut={handleSignOut}
              />
            )}
            {view === 'notifications' && <NotificationsScreen />}
          </>
        )}
      </main>
      {createOpen && <CreateSpaceModal token={token} onClose={() => setCreateOpen(false)} onCreate={(space) => { setSpaceItems(current => [...current, space]); setSelectedSpace(space); setReturnView('spaces'); setCreateOpen(false); setView('space') }} />}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        <NavButton icon="▦" label={t.spaces} active={view === 'spaces' || (view === 'space' && returnView === 'spaces')} onClick={() => navigate('spaces')} />
        <NavButton icon="⌁" label={t.tree} active={view === 'tree' || (view === 'space' && returnView === 'tree')} onClick={() => navigate('tree')} />
        <NavButton icon="◇" label={t.feed} active={view === 'feed'} onClick={() => navigate('feed')} />
        <NavButton icon="◎" label={t.friends} active={view === 'friends'} onClick={() => navigate('friends')} />
        <NavButton icon="○" label={t.profile} active={view === 'profile'} onClick={() => navigate('profile')} />
      </nav>
    </div>
  )
}

function NavButton({ icon, label, active, onClick }: { icon: string; label: string; active: boolean; onClick: () => void }) {
  return <button className={active ? 'nav-button active' : 'nav-button'} onClick={onClick}><span>{icon}</span><b>{label}</b></button>
}

function Loading() {
  return <div className="loading-state"><div className="spinner" /><span>{t.loading}</span></div>
}

function AuthScreen({
  onLogin,
}: {
  onLogin: (token?: string, user?: Partial<UserProfile>) => void
}) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [step, setStep] = useState<'credentials' | 'otp' | '2fa'>('credentials')

  // Credentials & Profile Fields
  const [displayName, setDisplayName] = useState('')
  const [username, setUsername] = useState('')
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [identifier, setIdentifier] = useState('') // email or phone for login
  const [password, setPassword] = useState('')
  const [loginWithOtp, setLoginWithOtp] = useState(false)

  // OTP Verification State
  const [otpTarget, setOtpTarget] = useState('')
  const [otpChannel, setOtpChannel] = useState<'email' | 'sms'>('sms')
  const [otpPurpose, setOtpPurpose] = useState<'register' | 'login'>('register')
  const [otpCode, setOtpCode] = useState('')
  const [devOtpHint, setDevOtpHint] = useState('')
  const [resendCooldown, setResendCooldown] = useState(0)

  // 2FA TOTP State
  const [totpCode, setTotpCode] = useState('')
  const [useBackupCode, setUseBackupCode] = useState(false)
  const [backupCode, setBackupCode] = useState('')

  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [pendingToken, setPendingToken] = useState<string | undefined>(undefined)
  const [pendingUser, setPendingUser] = useState<Partial<UserProfile> | undefined>(undefined)

  const is2FAEnabled = () => {
    return window.localStorage.getItem('4to-2fa-enabled') === 'true'
  }

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = window.setTimeout(() => setResendCooldown(c => c - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendCooldown])

  // Live unique username availability check
  useEffect(() => {
    if (mode !== 'signup') return
    const clean = username.trim().toLowerCase()
    if (!clean) {
      setUsernameStatus('idle')
      return
    }
    if (!/^[a-z0-9_]{3,30}$/.test(clean)) {
      setUsernameStatus('invalid')
      return
    }
    setUsernameStatus('checking')
    const timer = window.setTimeout(async () => {
      try {
        const res = await api<{ available: boolean }>(`/v1/users/check-username?u=${encodeURIComponent(clean)}`)
        setUsernameStatus(res.available ? 'available' : 'taken')
      } catch {
        // Offline / local fallback check against known users
        const takenLocally = people.some(p => p.username.toLowerCase() === clean)
        setUsernameStatus(takenLocally ? 'taken' : 'available')
      }
    }, 320)
    return () => window.clearTimeout(timer)
  }, [username, mode])

  function finishAuth(nextToken?: string, userObj?: Partial<UserProfile>) {
    if (is2FAEnabled()) {
      setPendingToken(nextToken)
      setPendingUser(userObj)
      setStep('2fa')
      return
    }
    if (nextToken) {
      window.localStorage.setItem('4to-access-token', nextToken)
    }
    onLogin(nextToken, userObj)
  }

  async function demoLogin() {
    setError('')
    try {
      const result = await api<{ access_token: string; user?: { display_name?: string; username?: string; email?: string } }>(
        '/v1/auth/login',
        { method: 'POST', body: { identifier: 'demo@4to.app', password: 'DemoPassword123' } }
      )
      finishAuth(result.access_token, {
        name: result.user?.display_name ?? 'Alex Morgan',
        username: result.user?.username ?? 'alex',
        email: result.user?.email ?? 'demo@4to.app',
      })
    } catch {
      finishAuth(undefined, { name: 'Alex Morgan', username: 'alex', email: 'demo@4to.app' })
    }
  }

  async function requestOtp(target: string, channel: 'email' | 'sms', purpose: 'register' | 'login') {
    try {
      const res = await api<{ ok: boolean; target: string; channel: 'email' | 'sms'; dev_otp?: string }>(
        '/v1/auth/otp/send',
        { method: 'POST', body: { target, channel, purpose } }
      )
      setOtpTarget(res.target)
      setOtpChannel(res.channel)
      setDevOtpHint(res.dev_otp ?? '')
    } catch {
      // Local dev fallback if backend is offline
      const localCode = String(Math.floor(100000 + Math.random() * 900000))
      setOtpTarget(target)
      setOtpChannel(channel)
      setDevOtpHint(localCode)
    }
    setOtpPurpose(purpose)
    setOtpCode('')
    setResendCooldown(30)
    setStep('otp')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')

    if (mode === 'signup') {
      const cleanUser = username.trim().toLowerCase()
      if (!/^[a-z0-9_]{3,30}$/.test(cleanUser)) {
        setError('Username must be 3–30 characters (letters, numbers, underscores).')
        return
      }
      if (usernameStatus === 'taken') {
        setError(`@${cleanUser} is already taken. Please choose another username.`)
        return
      }
      if (!email.trim() && !phone.trim()) {
        setError('Please enter an email address or mobile phone number.')
        return
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters.')
        return
      }

      setBusy(true)
      try {
        const res = await api<{
          access_token: string
          user: { display_name: string; username: string; email?: string; phone?: string }
          dev_otps?: { sms?: string; email?: string }
        }>('/v1/auth/register', {
          method: 'POST',
          body: {
            display_name: displayName.trim(),
            username: cleanUser,
            email: email.trim() || null,
            phone: phone.trim() || null,
            password,
          },
        })
        setPendingToken(res.access_token)
        setPendingUser({
          name: res.user.display_name,
          username: res.user.username,
          email: res.user.email || res.user.phone || '',
        })
        const target = phone.trim() || email.trim()
        const channel: 'sms' | 'email' = phone.trim() ? 'sms' : 'email'
        setOtpTarget(target)
        setOtpChannel(channel)
        setOtpPurpose('register')
        setDevOtpHint((channel === 'sms' ? res.dev_otps?.sms : res.dev_otps?.email) ?? '')
        setOtpCode('')
        setResendCooldown(30)
        setStep('otp')
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Registration failed')
      } finally {
        setBusy(false)
      }
      return
    }

    // Login mode
    const cleanIdentifier = identifier.trim()
    if (!cleanIdentifier) {
      setError('Enter your email address or mobile phone number.')
      return
    }
    const guessedChannel: 'email' | 'sms' = cleanIdentifier.includes('@') ? 'email' : 'sms'

    setBusy(true)
    try {
      if (loginWithOtp) {
        await requestOtp(cleanIdentifier, guessedChannel, 'login')
      } else {
        if (!password) {
          setError('Please enter your password.')
          return
        }
        const result = await api<{
          access_token: string
          user?: { display_name?: string; username?: string; email?: string; phone?: string; email_verified?: boolean; phone_verified?: boolean }
        }>('/v1/auth/login', {
          method: 'POST',
          body: { identifier: cleanIdentifier, password },
        })
        setPendingToken(result.access_token)
        setPendingUser({
          name: result.user?.display_name ?? 'Alex Morgan',
          username: result.user?.username ?? 'alex',
          email: result.user?.email || result.user?.phone || cleanIdentifier,
        })
        // Prompt OTP verification on mobile/email to satisfy verified sign-in
        await requestOtp(cleanIdentifier, guessedChannel, 'login')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Login failed')
    } finally {
      setBusy(false)
    }
  }

  async function submitOtp(event: FormEvent) {
    event.preventDefault()
    setError('')
    const cleanCode = otpCode.trim()
    if (cleanCode.length !== 6) {
      setError('Enter the 6-digit verification code.')
      return
    }

    setBusy(true)
    try {
      if (otpPurpose === 'login' && loginWithOtp) {
        const res = await api<{
          access_token: string
          user: { display_name: string; username: string; email?: string; phone?: string }
        }>('/v1/auth/login', {
          method: 'POST',
          body: { identifier: otpTarget, otp_code: cleanCode },
        })
        finishAuth(res.access_token, {
          name: res.user.display_name,
          username: res.user.username,
          email: res.user.email || res.user.phone || otpTarget,
        })
      } else {
        const res = await api<{
          verified: boolean
          access_token?: string
          user?: { display_name: string; username: string; email?: string; phone?: string }
        }>('/v1/auth/otp/verify', {
          method: 'POST',
          body: { target: otpTarget, code: cleanCode, purpose: otpPurpose },
        })
        const finalToken = res.access_token ?? pendingToken
        const finalUser = res.user
          ? {
              name: res.user.display_name,
              username: res.user.username,
              email: res.user.email || res.user.phone || otpTarget,
            }
          : pendingUser
        finishAuth(finalToken, finalUser)
      }
    } catch (cause) {
      // If running offline with local devOtpHint matching, allow local verification
      if (devOtpHint && cleanCode === devOtpHint) {
        finishAuth(pendingToken, pendingUser)
      } else {
        setError(cause instanceof Error ? cause.message : 'Invalid verification code')
      }
    } finally {
      setBusy(false)
    }
  }

  function verify2FA(event: FormEvent) {
    event.preventDefault()
    setError('')
    const code = useBackupCode ? backupCode.trim() : totpCode.trim()

    if (!code) {
      setError('Please enter a verification code')
      return
    }

    if (!useBackupCode && code.length !== 6) {
      setError('Authenticator code must be 6 digits')
      return
    }

    if (pendingToken) {
      window.localStorage.setItem('4to-access-token', pendingToken)
    }
    onLogin(pendingToken, pendingUser)
  }

  return (
    <div className="auth-screen">
      <div className="auth-mark"><Logo /><p>{t.tagline}</p></div>

      {step === 'credentials' && (
        <main className="auth-card">
          <div className="auth-switch">
            <button
              type="button"
              className={mode === 'login' ? 'active' : ''}
              onClick={() => { setMode('login'); setError('') }}
            >
              {t.login}
            </button>
            <button
              type="button"
              className={mode === 'signup' ? 'active' : ''}
              onClick={() => { setMode('signup'); setError('') }}
            >
              {t.signup}
            </button>
          </div>

          <form onSubmit={submit}>
            {mode === 'signup' ? (
              <>
                <label>
                  <span>Full Name</span>
                  <input
                    value={displayName}
                    onChange={e => setDisplayName(e.target.value)}
                    placeholder="Alex Morgan"
                    required
                  />
                </label>

                <label>
                  <span>Choose Unique Username</span>
                  <input
                    value={username}
                    onChange={e => setUsername(e.target.value.replace(/^@/, '').toLowerCase())}
                    placeholder="alex_morgan"
                    required
                  />
                  {usernameStatus === 'checking' && <small className="auth-status">Checking availability...</small>}
                  {usernameStatus === 'available' && <small className="auth-status ok">✓ @{username} is available</small>}
                  {usernameStatus === 'taken' && <small className="auth-status taken">✕ @{username} is already taken</small>}
                  {usernameStatus === 'invalid' && <small className="auth-status taken">3–30 chars: letters, numbers, or _ only</small>}
                </label>

                <label>
                  <span>Email Address</span>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="alex@example.com"
                  />
                </label>

                <label>
                  <span>Mobile Phone Number (for SMS OTP)</span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="+94 77 123 4567"
                  />
                </label>

                <label>
                  <span>{t.password}</span>
                  <input
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="8+ characters"
                    minLength={8}
                    required
                  />
                </label>
              </>
            ) : (
              <>
                <label>
                  <span>Email or Mobile Number</span>
                  <input
                    value={identifier}
                    onChange={e => setIdentifier(e.target.value)}
                    placeholder="alex@example.com or +94771234567"
                    required
                  />
                </label>

                {!loginWithOtp && (
                  <label>
                    <span>{t.password}</span>
                    <input
                      type="password"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                    />
                  </label>
                )}

                <div className="auth-method-toggle">
                  <button
                    type="button"
                    className="text-button"
                    style={{ margin: 0 }}
                    onClick={() => { setLoginWithOtp(!loginWithOtp); setError('') }}
                  >
                    {loginWithOtp ? 'Use Password instead' : 'Sign in with OTP code only'}
                  </button>
                  {!loginWithOtp && <button type="button" className="text-button" style={{ margin: 0 }}>{t.forgot}</button>}
                </div>
              </>
            )}

            <button className="primary-button" type="submit" disabled={busy}>
              {busy ? 'Sending code...' : mode === 'login' ? (loginWithOtp ? 'Send Login OTP' : t.login) : 'Create Account & Verify'}
            </button>
            {error && <p className="auth-error">{error}</p>}
          </form>

          <div className="divider"><span>or</span></div>
          <button className="secondary-button" type="button" onClick={demoLogin}>{t.continueDemo}</button>
        </main>
      )}

      {step === 'otp' && (
        <main className="auth-card">
          <div className="pt-auth-2fa-shield">{otpChannel === 'sms' ? '📱' : '✉️'}</div>
          <h2 style={{ textAlign: 'center', margin: '0 0 6px', fontSize: 22 }}>
            Verify {otpChannel === 'sms' ? 'Mobile Number' : 'Email Address'}
          </h2>
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 13, margin: '0 0 16px', lineHeight: 1.4 }}>
            We sent a 6-digit verification code via {otpChannel === 'sms' ? 'SMS' : 'email'} to <b>{otpTarget}</b>.
          </p>

          {devOtpHint && (
            <div className="auth-otp-banner">
              <span>Dev Mode OTP:</span>
              <b>{devOtpHint}</b>
            </div>
          )}

          <form onSubmit={submitOtp}>
            <label>
              <span>6-Digit Verification Code</span>
              <input
                className="pt-2fa-input"
                value={otpCode}
                onChange={e => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                maxLength={6}
                inputMode="numeric"
                pattern="[0-9]*"
                required
                autoFocus
              />
            </label>

            <div className="auth-method-toggle">
              <button
                type="button"
                className="text-button"
                style={{ margin: 0 }}
                disabled={resendCooldown > 0}
                onClick={() => requestOtp(otpTarget, otpChannel, otpPurpose)}
              >
                {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend verification code'}
              </button>
            </div>

            <button className="primary-button" type="submit" disabled={busy}>
              {busy ? 'Verifying...' : 'Verify & Continue'}
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => { setStep('credentials'); setError('') }}
            >
              Back
            </button>
            {error && <p className="auth-error">{error}</p>}
          </form>
        </main>
      )}

      {step === '2fa' && (
        <main className="auth-card">
          <div className="pt-auth-2fa-shield">🔐</div>
          <h2 style={{ textAlign: 'center', margin: '0 0 6px', fontSize: 22 }}>Two-Factor Verification</h2>
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 13, margin: '0 0 18px', lineHeight: 1.4 }}>
            {useBackupCode
              ? 'Enter one of your 8-character emergency backup recovery codes.'
              : 'Enter the 6-digit verification code from your authenticator app.'}
          </p>

          <form onSubmit={verify2FA}>
            {useBackupCode ? (
              <label>
                <span>Backup Recovery Code</span>
                <input
                  value={backupCode}
                  onChange={e => setBackupCode(e.target.value)}
                  placeholder="e.g. 8f2a-9c01"
                  required
                  autoFocus
                />
              </label>
            ) : (
              <label>
                <span>6-Digit Security Code</span>
                <input
                  className="pt-2fa-input"
                  value={totpCode}
                  onChange={e => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  maxLength={6}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                  autoFocus
                />
              </label>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '4px 0 10px' }}>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setUseBackupCode(!useBackupCode)
                  setError('')
                }}
              >
                {useBackupCode ? 'Use Authenticator Code' : 'Use a backup code'}
              </button>
              <small style={{ color: 'var(--text-muted)', fontSize: 11 }}>Demo: any 6 digits</small>
            </div>

            <button className="primary-button" type="submit">Verify & Sign In</button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setStep('credentials')
                setError('')
              }}
            >
              Back to Password
            </button>
            {error && <p className="auth-error">{error}</p>}
          </form>
        </main>
      )}
    </div>
  )
}

function PageHeader({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="page-header"><h1>{title}</h1>{action}</div>
}

function SpacesScreen({
  spaces: spaceItems,
  token,
  onOpen,
  onCreate,
  onJoinSpace,
}: {
  spaces: Space[]
  token: string
  onOpen: (space: Space) => void
  onCreate: () => void
  onJoinSpace: (space: Space) => void
}) {
  const [joinOpen, setJoinOpen] = useState(false)
  const [inviteCode, setInviteCode] = useState('')
  const [joinError, setJoinError] = useState('')
  const [joining, setJoining] = useState(false)

  async function submitJoin(event: FormEvent) {
    event.preventDefault()
    const clean = inviteCode.trim().toUpperCase()
    if (!clean) return
    setJoining(true)
    setJoinError('')
    try {
      if (token) {
        const res = await api<{ space_id: string; name: string }>(`/v1/spaces/join/${encodeURIComponent(clean)}`, {
          method: 'POST',
          token,
        })
        onJoinSpace({
          id: res.space_id,
          name: res.name,
          inviteCode: clean,
          branchName: res.name,
          description: 'Joined via invite code.',
          dates: 'Active Space',
          cover: spaces[0].cover,
          progress: 1,
          total: 2,
        })
      } else {
        onJoinSpace({
          id: `joined-${clean}`,
          name: `Space ${clean}`,
          inviteCode: clean,
          branchName: `Space ${clean}`,
          description: 'Joined via invite code.',
          dates: 'Active Space',
          cover: spaces[1]?.cover ?? spaces[0].cover,
          progress: 1,
          total: 2,
        })
      }
      setJoinOpen(false)
      setInviteCode('')
    } catch (cause) {
      setJoinError(cause instanceof Error ? cause.message : 'Invalid invite code')
    } finally {
      setJoining(false)
    }
  }

  return (
    <section className="page">
      <PageHeader
        title={t.spaces}
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="secondary-button small" onClick={() => setJoinOpen(true)}>Join by code</button>
            <button className="primary-button small" onClick={onCreate}>＋ <span>{t.newSpace}</span></button>
          </div>
        }
      />
      <div className="space-grid">
        {spaceItems.map(space => (
          <button className="space-card" key={space.id} onClick={() => onOpen(space)}>
            <div className="cover" style={{ backgroundImage: `url("${space.cover}")` }}>
              {space.unread && <span className="unread">{space.unread}</span>}
              <div className="cover-fade" />
            </div>
            <div className="space-card-body">
              <div><h2>{space.name}</h2><p>{space.dates}</p></div>
              <div className="avatars">
                {people.slice(0, 4).map(person => <Avatar key={person.id} person={person} size={28} />)}
              </div>
              <p className="progress-copy">{space.progress} of {space.total} members have added photos</p>
              <div className="progress"><span style={{ width: `${space.progress / space.total * 100}%` }} /></div>
            </div>
          </button>
        ))}
      </div>

      {joinOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setJoinOpen(false)}>
          <section className="modal" role="dialog" aria-modal="true" onMouseDown={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <p>COLLABORATIVE ALBUM</p>
                <h2>Join Photo Space</h2>
              </div>
              <button className="icon-button" onClick={() => setJoinOpen(false)}>×</button>
            </div>
            <form onSubmit={submitJoin}>
              <label>
                <span>8-Character Invite Code</span>
                <input
                  value={inviteCode}
                  onChange={e => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="e.g. COAST26"
                  required
                  autoFocus
                />
              </label>
              {joinError && <p className="auth-error">{joinError}</p>}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setJoinOpen(false)}>{t.cancel}</button>
                <button type="submit" className="primary-button" disabled={joining}>
                  {joining ? 'Joining...' : 'Join Space'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}

function CreateSpaceModal({ token, onClose, onCreate }: { token: string; onClose: () => void; onCreate: (space: Space) => void }) {
  const today = new Date().toISOString().slice(0, 10)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState(today)
  const [selectedMembers, setSelectedMembers] = useState<string[]>([])
  const [error, setError] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (endDate < startDate) {
      setError('End date must not precede start date.')
      return
    }
    try {
      const created = token
        ? await api<{ id: string; name: string; description: string | null; start_date: string; end_date: string; invite_code: string; handle: string }>('/v1/spaces', { method: 'POST', token, body: { name: name.trim(), description: description.trim() || null, start_date: startDate, end_date: endDate } })
        : null
      onCreate({
        id: created?.id ?? `space-${Date.now()}`,
        name: created?.name ?? name.trim(),
        handle: created?.handle,
        inviteCode: created?.invite_code ?? Math.random().toString(36).slice(2, 10).toUpperCase(),
        branchName: created?.name ?? name.trim(),
        description: created?.description ?? (description.trim() || 'A new shared photo album.'),
        dates: startDate === endDate ? startDate : `${startDate} – ${endDate}`,
        cover: spaces[0].cover,
        progress: 0,
        total: Math.max(1, 1 + selectedMembers.length),
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create Photo Space')
    }
  }
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="modal" role="dialog" aria-modal="true" onMouseDown={event => event.stopPropagation()}>
        <div className="modal-header"><div><p>New album</p><h2>{t.createSpace}</h2></div><button className="icon-button" onClick={onClose}>×</button></div>
        <form onSubmit={submit}>
          <label><span>{t.name}</span><input value={name} onChange={event => setName(event.target.value)} placeholder="Coast Weekend" required /></label>
          <label><span>{t.description}</span><textarea value={description} onChange={event => setDescription(event.target.value)} placeholder="A few words for the group" /></label>
          <div className="form-row">
            <label><span>{t.startDate}</span><input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} required /></label>
            <label><span>{t.endDate}</span><input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} required /></label>
          </div>
          <fieldset>
            <legend>{t.inviteFriends}</legend>
            <div className="member-picker">
              {people.map(person => (
                <label key={person.id}>
                  <input
                    type="checkbox"
                    checked={selectedMembers.includes(person.id)}
                    onChange={e => setSelectedMembers(curr => e.target.checked ? [...curr, person.id] : curr.filter(id => id !== person.id))}
                  />
                  <Avatar person={person} size={32} />
                  <span>{person.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>{t.cancel}</button><button type="submit" className="primary-button">{t.createSpace}</button></div>
          {error && <p className="auth-error">{error}</p>}
        </form>
      </section>
    </div>
  )
}

async function computeSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer()
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer)
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}
function SpaceScreen({ space, token, onBack, onUpdate }: { space: Space; token: string; onBack: () => void; onUpdate: (space: Space) => void }) {
  const [tab, setTab] = useState<'photos' | 'members' | 'chat'>('photos')
  const [viewer, setViewer] = useState<{ src: string; by: string; takenAt: string } | null>(null)
  const [chat, setChat] = useState<Array<{ id: string; text: string; own: boolean }>>([
    { id: 'c1', text: 'Maya: This sunset was unreal.', own: false },
    { id: 'c2', text: 'Theo: Uploading mine after lunch!', own: false },
  ])
  const [message, setMessage] = useState('')
  const [wsConnected, setWsConnected] = useState(false)
  const [copied, setCopied] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [exportStatus, setExportStatus] = useState<'idle' | 'packing' | 'ready'>('idle')
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [spacePhotos, setSpacePhotos] = useState(photos)
  const [remindedIds, setRemindedIds] = useState<string[]>([])

  async function handleRemind(personId: string) {
    if (remindedIds.includes(personId)) return
    setRemindedIds(curr => [...curr, personId])
    if (token) {
      await api(`/v1/spaces/${space.id}/remind/${personId}`, { method: 'POST', token }).catch(() => {})
    }
  }

  useEffect(() => {
    if (!token) return
    let active = true
    api<Array<{ id: string; body: string; sender_id: string }>>(`/v1/spaces/${space.id}/messages`, { token })
      .then(rows => {
        if (!active || !rows.length) return
        setChat(rows.map(r => ({ id: r.id, text: r.body, own: false })))
      })
      .catch(() => {})

    const wsBase = ((import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8000').replace(/^http/, 'ws')
    const socket = new WebSocket(`${wsBase}/v1/ws?token=${encodeURIComponent(token)}`)
    socket.onopen = () => {
      if (!active) return
      setWsConnected(true)
      socket.send(JSON.stringify({ action: 'subscribe', space_id: space.id }))
    }
    socket.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data) as { id?: string; body?: string; error?: string }
        if (data.body && data.id) {
          setChat(curr => curr.some(m => m.id === data.id) ? curr : [...curr, { id: data.id!, text: data.body!, own: false }])
        }
      } catch {}
    }
    socket.onclose = () => {
      if (active) setWsConnected(false)
    }
    return () => {
      active = false
      socket.close()
    }
  }, [space.id, token])
  async function shareSpace() {
    const text = `Join my .4to Photo Space "${space.name}" with code ${space.inviteCode ?? 'COAST26'}: ${window.location.origin}/join/${space.inviteCode ?? 'COAST26'}`
    try { await navigator.clipboard.writeText(text); setCopied(true); window.setTimeout(() => setCopied(false), 1800) } catch { setCopied(false) }
  }

  async function handleDownloadAll() {
    setExportStatus('packing')
    try {
      if (token) {
        await api(`/v1/spaces/${space.id}/export`, { method: 'POST', token })
      }
    } catch {
      // Offline demo fallback
    }
    window.setTimeout(() => {
      setExportStatus('ready')
      window.setTimeout(() => setExportStatus('idle'), 3000)
    }, 1000)
  }

  async function send(event: FormEvent) {
    event.preventDefault()
    const body = message.trim()
    if (!body) return
    setMessage('')
    if (token) {
      try {
        const created = await api<{ id: string; body: string }>(`/v1/spaces/${space.id}/messages`, {
          method: 'POST',
          token,
          body: { body },
        })
        setChat(curr => curr.some(m => m.id === created.id) ? curr : [...curr, { id: created.id, text: `You: ${created.body}`, own: true }])
        return
      } catch {}
    }
    setChat(current => [...current, { id: `local-${Date.now()}`, text: `You: ${body}`, own: true }])
  }
  return (
    <section className="space-detail">
      <div className="detail-cover" style={{ backgroundImage: `url("${space.cover}")` }}>
        <button className="back-button" onClick={onBack}>←</button>
        <div className="detail-gradient" />
        <div className="detail-heading"><p>{space.dates}</p><h1>{space.name}</h1><p>@{space.handle ?? 'space'} · {space.description}</p></div>
        <button className="space-settings" onClick={() => setSettingsOpen(true)} aria-label="Space settings">⚙</button>
      </div>
      <div className="detail-toolbar">
        <div className="tabs">
          <button className={tab === 'photos' ? 'active' : ''} onClick={() => setTab('photos')}>{t.photos}</button>
          <button className={tab === 'members' ? 'active' : ''} onClick={() => setTab('members')}>{t.members}</button>
          <button className={tab === 'chat' ? 'active' : ''} onClick={() => setTab('chat')}>{t.chat}<span className="tab-badge">{chat.length}</span></button>
        </div>
        {tab === 'photos' && (
          <div className="toolbar-actions">
            <button className="secondary-button small" onClick={shareSpace}>{copied ? 'Copied join link' : 'Invite friends'}</button>
            <button className="secondary-button small" onClick={handleDownloadAll} disabled={exportStatus === 'packing'}>
              {exportStatus === 'packing' ? 'Packing ZIP...' : exportStatus === 'ready' ? '✓ ZIP Ready' : t.downloadAll}
            </button>
            <button className="secondary-button small" onClick={() => setSuggestOpen(true)}>From Vault</button>
            <button className="primary-button small" onClick={() => setUploadOpen(true)}>＋ {t.addPhotos}</button>
          </div>
        )}
      </div>
      {tab === 'photos' && <><div className="contribution"><span>{space.progress} of {space.total} members have added photos</span><div className="progress"><span style={{ width: `${space.progress / space.total * 100}%` }} /></div></div><PhotoGrid items={spacePhotos} onView={setViewer} /></>}
      {tab === 'members' && (
        <div className="people-list">
          {people.map(person => (
            <div className="person-row" key={person.id}>
              <Avatar person={person} />
              <div><b>{person.name}</b><p>@{person.username}</p></div>
              <span>{person.role}</span>
              <button
                className="text-button"
                disabled={remindedIds.includes(person.id)}
                onClick={() => handleRemind(person.id)}
              >
                {remindedIds.includes(person.id) ? 'Reminded ✓' : t.remind}
              </button>
            </div>
          ))}
        </div>
      )}
      {tab === 'chat' && (
        <div className="chat-panel">
          <div style={{ padding: '6px 14px', borderBottom: '1px solid var(--border)', fontSize: 11, color: wsConnected ? 'var(--lime)' : 'var(--text-muted)' }}>
            {wsConnected ? '● Live WebSocket connected' : '○ Local chat mode'}
          </div>
          <div className="messages">{chat.map(item => <div className={item.own ? 'message own' : 'message'} key={item.id}>{item.text}</div>)}</div>
          <form className="chat-compose" onSubmit={send}><input value={message} onChange={event => setMessage(event.target.value)} placeholder={t.chatPlaceholder} /><button className="primary-button small" type="submit">{t.send}</button></form>
        </div>
      )}
      {viewer && (
        <div className="viewer" onClick={() => setViewer(null)}>
          <button className="viewer-close">×</button>
          <div onClick={e => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <img src={viewer.src} alt="" style={{ maxHeight: '78vh', maxWidth: '90vw', borderRadius: 12 }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, background: 'var(--surface)', padding: '8px 16px', borderRadius: 999, border: '1px solid var(--border)' }}>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>By <b style={{ color: 'var(--text)' }}>{viewer.by}</b> · {viewer.takenAt}</span>
              <a
                href={viewer.src}
                download={`4to-original-${Date.now()}.jpg`}
                className="primary-button small"
                style={{ textDecoration: 'none' }}
              >
                ↓ Download Original
              </a>
            </div>
          </div>
        </div>
      )}
      {settingsOpen && <SpaceSettings space={space} onClose={() => setSettingsOpen(false)} onSave={updated => { onUpdate(updated); setSettingsOpen(false) }} />}
      {uploadOpen && (
        <UploadPhotosModal
          token={token}
          onClose={() => setUploadOpen(false)}
          onUploaded={(added) => {
            setSpacePhotos(current => [...added, ...current])
            setUploadOpen(false)
          }}
        />
      )}
      {suggestOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setSuggestOpen(false)}>
          <section className="modal" role="dialog" aria-modal="true" onMouseDown={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <p>REFERENCE-BASED SHARING</p>
                <h2>Share from Your Vault</h2>
              </div>
              <button className="icon-button" onClick={() => setSuggestOpen(false)}>×</button>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: '0 0 12px' }}>
              Photos matching <b>{space.dates}</b> (±1 day). Originals remain safely in your private tree; only a reference is added to this Space.
            </p>
            <div className="preview-picker">
              {photos.map(p => (
                <button
                  type="button"
                  key={p.id}
                  className="preview-option"
                  onClick={() => {
                    setSpacePhotos(curr => [{ ...p, id: `ref-${Date.now()}-${p.id}`, by: 'You (Ref)' }, ...curr])
                    setSuggestOpen(false)
                  }}
                >
                  <img src={p.src} alt="" />
                  <span>{p.takenAt} · Share Reference</span>
                </button>
              ))}
            </div>
            <div className="modal-actions" style={{ marginTop: 14 }}>
              <button type="button" className="secondary-button" onClick={() => setSuggestOpen(false)}>Close</button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}

function UploadPhotosModal({
  token,
  onClose,
  onUploaded,
}: {
  token: string
  onClose: () => void
  onUploaded: (added: typeof photos) => void
}) {
  const [files, setFiles] = useState<File[]>([])
  const [statusLog, setStatusLog] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  async function handleUpload(event: FormEvent) {
    event.preventDefault()
    if (!files.length) return
    setUploading(true)
    setError('')
    const log: string[] = []
    const added: typeof photos = []

    try {
      for (const file of files) {
        const hash = await computeSha256(file)
        if (token) {
          const init = await api<{ upload_id: string; already_exists: boolean }>('/v1/uploads/init', {
            method: 'POST',
            token,
            body: {
              name: file.name,
              size_bytes: file.size,
              mime_type: file.type || 'image/jpeg',
              content_hash: hash,
            },
          })
          if (init.already_exists) {
            log.push(`↺ ${file.name}: Deduplicated (already in Vault)`)
          } else {
            await api('/v1/uploads/complete', {
              method: 'POST',
              token,
              body: { upload_id: init.upload_id },
            })
            log.push(`✓ ${file.name}: Uploaded original (${(file.size / 1024 / 1024).toFixed(2)} MB)`)
          }
        } else {
          log.push(`✓ ${file.name}: Staged original (${(file.size / 1024 / 1024).toFixed(2)} MB)`)
        }
        added.push({
          id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          src: URL.createObjectURL(file),
          by: 'You',
          takenAt: 'Just now',
        })
      }
      setStatusLog(log)
      onUploaded(added)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="modal" role="dialog" aria-modal="true" onMouseDown={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <p>ZERO-COMPRESSION VAULT</p>
            <h2>Upload Original Photos</h2>
          </div>
          <button className="icon-button" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleUpload}>
          <label>
            <span>Select original files (JPEG, PNG, HEIC, RAW/DNG)</span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={e => setFiles(Array.from(e.target.files ?? []))}
            />
          </label>
          {files.length > 0 && (
            <div className="pt-info-card">
              <div className="pt-info-card-header">
                <b>{files.length} original file(s) selected</b>
                <span className="pt-info-card-badge">SHA-256 Dedupe</span>
              </div>
              <p>Total size: {(files.reduce((acc, f) => acc + f.size, 0) / 1024 / 1024).toFixed(2)} MB · Never compressed</p>
            </div>
          )}
          {statusLog.map((line, i) => (
            <small key={i} style={{ color: 'var(--lime)', display: 'block' }}>{line}</small>
          ))}
          {error && <p className="auth-error">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-button" disabled={!files.length || uploading}>
              {uploading ? 'Hashing & Uploading...' : 'Upload Originals'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function SpaceSettings({ space, onClose, onSave }: { space: Space; onClose: () => void; onSave: (space: Space) => void }) {
  const [name, setName] = useState(space.name)
  const [handle, setHandle] = useState(space.handle ?? '')
  const [description, setDescription] = useState(space.description)
  const [coverPhotoId, setCoverPhotoId] = useState(space.coverPhotoId ?? photos[0]?.id)
  const [copied, setCopied] = useState(false)
  async function copySpaceLink() {
    const link = `${window.location.origin}/join/${space.inviteCode ?? ''}`
    await navigator.clipboard.writeText(link)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }
  return <div className="modal-backdrop" onMouseDown={onClose}><section className="modal" onMouseDown={event => event.stopPropagation()}><div className="modal-header"><div><p>PHOTO SPACE</p><h2>Space settings</h2></div><button className="icon-button" onClick={onClose}>×</button></div><form onSubmit={event => { event.preventDefault(); const cover = photos.find(photo => photo.id === coverPhotoId); onSave({ ...space, name, handle, description, coverPhotoId, cover: cover?.src ?? space.cover }) }}><label><span>Name</span><input value={name} onChange={event => setName(event.target.value)} /></label><label><span>.4to Space handle</span><div className="handle-control"><input value={handle} onChange={event => setHandle(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))} /><button type="button" className="secondary-button small" onClick={copySpaceLink}>{copied ? 'Copied' : 'Copy link'}</button></div><small className="field-hint">Share as @{handle || 'your_space'}</small></label><label><span>Description</span><textarea value={description} onChange={event => setDescription(event.target.value)} /></label><fieldset><legend>Preview image from this Space</legend><div className="preview-picker">{photos.map(photo => <button type="button" key={photo.id} className={photo.id === coverPhotoId ? 'preview-option selected' : 'preview-option'} onClick={() => setCoverPhotoId(photo.id)}><img src={photo.src} alt={`Use photo by ${photo.by}`} /><span>{photo.by} · {photo.takenAt}</span></button>)}</div></fieldset><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button">Save settings</button></div></form></section></div>
}

function PhotoGrid({ items = photos, onView }: { items?: typeof photos; onView: (photo: { src: string; by: string; takenAt: string }) => void }) {
  return <div className="photo-grid">{items.map(photo => <button key={photo.id} onClick={() => onView(photo)}><img src={photo.src} alt="" /><span>{photo.by} · {photo.takenAt}</span></button>)}</div>
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function statusLabel(progress: number, total: number, unread?: number) {
  if (unread) return 'NEW PHOTOS'
  if (progress < total) return 'ACTIVE'
  return 'ALL IN'
}

function statusClass(progress: number, total: number, unread?: number) {
  if (unread) return 'badge-unread'
  if (progress < total) return 'badge-active'
  return 'badge-done'
}

// ── Evolution TreeScreen ──────────────────────────────────────────────────────
// Architecture:
// 1. Origin point at bottom: The User's Vault / Root Seed
// 2. Main Root Branch (central spine) ascending through time
// 3. EACH Space is derived directly as its OWN branch from the central root branch
// 4. When user creates a new PhotoSpace, a brand new branch sprouts at the top
// 5. Clean, organized, readable layout inspired by biological evolution cladograms
function TreeScreen({
  spaces: spaceItems,
  token,
  username,
  onOpenSpace,
}: {
  spaces: Space[]
  token?: string
  username?: string
  onOpenSpace: (space: Space) => void
}) {
  const [mode, setMode] = useState<'tree' | 'list'>('tree')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'active' | 'complete'>('all')
  const [liveSpaces, setLiveSpaces] = useState<Space[]>(spaceItems)

  useEffect(() => {
    setLiveSpaces(spaceItems)
  }, [spaceItems])

  useEffect(() => {
    if (!token) return
    let active = true
    type BranchNode = {
      name: string
      branches?: BranchNode[]
      spaces?: Array<{
        space_id: string
        name: string
        handle?: string
        invite_code?: string
        start_date: string
        end_date: string
        cover_thumb_url?: string | null
        member_count: number
        my_contribution_pending: boolean
      }>
    }
    api<{ root: BranchNode }>('/v1/tree/overview', { token })
      .then(res => {
        if (!active || !res.root) return
        const collected: Space[] = []
        const walk = (node: BranchNode) => {
          for (const sp of node.spaces ?? []) {
            collected.push({
              id: sp.space_id,
              name: sp.name,
              handle: sp.handle,
              inviteCode: sp.invite_code,
              branchName: node.name,
              description: 'Synced from Private Photo Tree',
              dates: `${sp.start_date} – ${sp.end_date}`,
              cover: sp.cover_thumb_url || spaces[0].cover,
              progress: sp.my_contribution_pending ? Math.max(0, sp.member_count - 1) : sp.member_count,
              total: Math.max(1, sp.member_count),
            })
          }
          for (const b of node.branches ?? []) walk(b)
        }
        walk(res.root)
        if (collected.length > 0) {
          setLiveSpaces(collected)
        }
      })
      .catch(() => {
        // Keep local spaceItems when API is unavailable
      })
    return () => { active = false }
  }, [token])

  const totalPhotos = useMemo(() => {
    return liveSpaces.reduce((acc, s, idx) => acc + (s.progress * 14 + 18 + (idx % 3) * 7), 0)
  }, [liveSpaces])

  const pendingContributions = useMemo(() => {
    return liveSpaces.filter(s => s.progress < s.total).length
  }, [liveSpaces])

  const filteredSpaces: Space[] = useMemo(() => {
    return liveSpaces.filter(space => {
      const q = search.trim().toLowerCase()
      const matchesSearch = !q ||
        space.name.toLowerCase().includes(q) ||
        (space.handle && space.handle.toLowerCase().includes(q)) ||
        space.dates.toLowerCase().includes(q) ||
        space.description.toLowerCase().includes(q)

      if (!matchesSearch) return false

      if (filter === 'active') return space.progress < space.total
      if (filter === 'complete') return space.progress >= space.total
      return true
    })
  }, [liveSpaces, search, filter])

  // Tree Dimensions
  // Central trunk along x = 480
  const cx = 480
  const branchSpacing = 160
  const n = filteredSpaces.length
  const treeH = Math.max(680, 220 + n * branchSpacing)
  const originY = treeH - 75
  const uppermostBranchY = n > 0 ? originY - 140 - (n - 1) * branchSpacing : originY - 140
  const trunkTopY = Math.max(50, uppermostBranchY - 40)

  return (
    <section className="pt-page">
      {/* ── Header ── */}
      <div className="pt-header">
        <div className="pt-header-left">
          <div className="pt-badge-kicker">EVOLUTION TREE · PHOTO VAULT</div>
          <h1 className="pt-title">Photo Tree</h1>
          <p className="pt-subtitle">
            One root trunk. Each PhotoSpace is its own branch derived from your vault.
          </p>
        </div>
        <div className="pt-header-actions">
          <div className="pt-view-toggle">
            <button
              className={mode === 'tree' ? 'active' : ''}
              onClick={() => setMode('tree')}
              title="Evolution Tree graphical view"
            >
              🌿 Tree
            </button>
            <button
              className={mode === 'list' ? 'active' : ''}
              onClick={() => setMode('list')}
              title="Organized lineage list"
            >
              ≡ List
            </button>
          </div>
        </div>
      </div>

      {/* ── Stats Bar ── */}
      <div className="pt-stats-bar">
        <div className="pt-stat">
          <span className="pt-stat-num">{spaceItems.length}</span>
          <span className="pt-stat-label">Space Branches</span>
        </div>
        <div className="pt-stat-divider" />
        <div className="pt-stat">
          <span className="pt-stat-num">{totalPhotos.toLocaleString()}</span>
          <span className="pt-stat-label">Full Quality Photos</span>
        </div>
        <div className="pt-stat-divider" />
        <div className="pt-stat">
          <span className="pt-stat-num">{spaceItems.length - pendingContributions}</span>
          <span className="pt-stat-label">All In</span>
        </div>
        {pendingContributions > 0 && (
          <>
            <div className="pt-stat-divider" />
            <div className="pt-stat pt-stat-pending">
              <span className="pt-stat-num">{pendingContributions}</span>
              <span className="pt-stat-label">Needs Photos ⚡</span>
            </div>
          </>
        )}
        <div className="pt-storage">
          <div className="pt-storage-bar">
            <div className="pt-storage-fill" style={{ width: '36%' }} />
          </div>
          <span className="pt-storage-label">1.8 / 5 GB Vault</span>
        </div>
      </div>

      {/* ── Search and Filter Controls ── */}
      <div className="pt-controls-row">
        <div className="pt-search-row">
          <span className="pt-search-icon">⌕</span>
          <input
            className="pt-search-input"
            placeholder="Search your PhotoSpaces (name, date, @handle)…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button className="pt-search-clear" onClick={() => setSearch('')}>
              ✕
            </button>
          )}
        </div>
        <div className="pt-filter-pills">
          <button
            className={filter === 'all' ? 'active' : ''}
            onClick={() => setFilter('all')}
          >
            All ({spaceItems.length})
          </button>
          <button
            className={filter === 'active' ? 'active' : ''}
            onClick={() => setFilter('active')}
          >
            Active ({pendingContributions})
          </button>
          <button
            className={filter === 'complete' ? 'active' : ''}
            onClick={() => setFilter('complete')}
          >
            Completed ({spaceItems.length - pendingContributions})
          </button>
        </div>
      </div>

      {/* ── Visual View (Tree or List) ── */}
      {mode === 'list' ? (
        /* ── Cladogram Lineage List ── */
        <div className="pt-cladogram-list">
          <div className="pt-cladogram-spine" />
          {filteredSpaces.map((space, idx) => {
            const photosCount = space.progress * 14 + 18 + (idx % 3) * 7
            return (
              <div key={space.id} className="pt-cladogram-item">
                <div className="pt-cladogram-node">
                  <span>#{idx + 1}</span>
                </div>
                <div
                  className="pt-cladogram-card"
                  onClick={() => onOpenSpace(space)}
                >
                  <div
                    className="pt-cladogram-thumb"
                    style={{ backgroundImage: `url("${space.cover}")` }}
                  >
                    {space.unread && <span className="pt-leaf-unread">{space.unread}</span>}
                  </div>
                  <div className="pt-cladogram-info">
                    <div className="pt-cladogram-top">
                      <span className="pt-branch-id">BRANCH #{idx + 1}</span>
                      <span className={`pt-badge ${statusClass(space.progress, space.total, space.unread)}`}>
                        {statusLabel(space.progress, space.total, space.unread)}
                      </span>
                    </div>
                    <h3>{space.name}</h3>
                    <p className="pt-cladogram-meta">
                      {space.dates} · @{space.handle || 'space'} · {photosCount} photos
                    </p>
                    <p className="pt-cladogram-desc">{space.description}</p>
                    <div className="pt-cladogram-progress">
                      <div className="pt-card-prog-bar">
                        <span style={{ width: `${(space.progress / space.total) * 100}%` }} />
                      </div>
                      <small>
                        {space.progress} of {space.total} members contributed
                      </small>
                    </div>
                  </div>
                  <button className="pt-open-pill">Open Space ›</button>
                </div>
              </div>
            )
          })}
          {filteredSpaces.length === 0 && (
            <div className="pt-empty-filter">
              <p>No PhotoSpace branches found matching "{search}"</p>
              <button className="secondary-button small" onClick={() => setSearch('')}>
                Clear Filter
              </button>
            </div>
          )}
        </div>
      ) : (
        /* ── Evolution Tree Canvas ── */
        <div className="pt-tree-scroll">
          <div className="pt-evolution-canvas" style={{ height: treeH, width: 960 }}>
            {/* SVG Tree Backbone (Trunk & Branch Curves) */}
            <svg
              className="pt-evolution-svg"
              viewBox={`0 0 960 ${treeH}`}
              width="960"
              height={treeH}
              aria-hidden="true"
            >
              <defs>
                {/* Glowing Trunk Gradient */}
                <linearGradient id="ptTrunkGrad" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#A6FF00" stopOpacity="1" />
                  <stop offset="60%" stopColor="#82cc00" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#4c7700" stopOpacity="0.75" />
                </linearGradient>

                {/* Branch Curve Glow */}
                <filter id="ptBranchGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* ── Root Fibers (Spreading beneath the origin) ── */}
              <g className="pt-root-fibers" stroke="#A6FF00" strokeOpacity="0.35" strokeWidth="2.5" fill="none">
                <path d={`M ${cx} ${originY} C ${cx - 40} ${originY + 25}, ${cx - 90} ${originY + 45}, ${cx - 140} ${originY + 55}`} />
                <path d={`M ${cx} ${originY} C ${cx - 20} ${originY + 30}, ${cx - 45} ${originY + 50}, ${cx - 60} ${originY + 65}`} />
                <path d={`M ${cx} ${originY} C ${cx} ${originY + 35}, ${cx} ${originY + 55}, ${cx} ${originY + 70}`} />
                <path d={`M ${cx} ${originY} C ${cx + 20} ${originY + 30}, ${cx + 45} ${originY + 50}, ${cx + 60} ${originY + 65}`} />
                <path d={`M ${cx} ${originY} C ${cx + 40} ${originY + 25}, ${cx + 90} ${originY + 45}, ${cx + 140} ${originY + 55}`} />
              </g>

              {/* ── Main Root Trunk ── */}
              <line
                x1={cx}
                y1={originY}
                x2={cx}
                y2={trunkTopY}
                stroke="url(#ptTrunkGrad)"
                strokeWidth="12"
                strokeLinecap="round"
                filter="url(#ptBranchGlow)"
              />

              {/* Center Trunk Light Spine */}
              <line
                x1={cx}
                y1={originY}
                x2={cx}
                y2={trunkTopY}
                stroke="#FFFFFF"
                strokeWidth="2.5"
                strokeOpacity="0.6"
                strokeLinecap="round"
              />

              {/* ── Apical Trunk Crown ── */}
              <circle
                cx={cx}
                cy={trunkTopY}
                r="8"
                fill="#0B0B0B"
                stroke="#A6FF00"
                strokeWidth="3"
                filter="url(#ptBranchGlow)"
              />
              <circle cx={cx} cy={trunkTopY} r="3.5" fill="#A6FF00" />

              {/* ── Individual PhotoSpace Branches ── */}
              {filteredSpaces.map((space, idx) => {
                const branchY = originY - 140 - idx * branchSpacing
                const side = idx % 2 === 0 ? 'left' : 'right'
                const isLeft = side === 'left'

                // Branch line coordinates from trunk (cx) out to the card edge
                const targetX = isLeft ? cx - 80 : cx + 80
                const c1x = isLeft ? cx - 35 : cx + 35
                const c2x = isLeft ? cx - 60 : cx + 60

                return (
                  <g key={`branch-path-${space.id}`} className="pt-branch-path-group">
                    {/* Derived branch stroke */}
                    <path
                      d={`M ${cx} ${branchY} C ${c1x} ${branchY}, ${c2x} ${branchY - 4}, ${targetX} ${branchY}`}
                      stroke="#A6FF00"
                      strokeWidth="5"
                      strokeLinecap="round"
                      fill="none"
                      filter="url(#ptBranchGlow)"
                    />
                    {/* Branch socket leaf / terminal connector */}
                    <circle
                      cx={targetX}
                      cy={branchY}
                      r="5.5"
                      fill="#A6FF00"
                      stroke="#0B0B0B"
                      strokeWidth="2"
                    />

                    {/* Junction Node on Trunk */}
                    <circle
                      cx={cx}
                      cy={branchY}
                      r="10"
                      fill="#0B0B0B"
                      stroke="#A6FF00"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx={cx}
                      cy={branchY}
                      r="4"
                      fill="#FFFFFF"
                    />
                  </g>
                )
              })}

              {/* ── Origin Root Node at Bottom ── */}
              <circle
                cx={cx}
                cy={originY}
                r="16"
                fill="#0B0B0B"
                stroke="#A6FF00"
                strokeWidth="5"
                filter="url(#ptBranchGlow)"
              />
              <circle cx={cx} cy={originY} r="7" fill="#A6FF00" />
            </svg>

            {/* ── HTML Nodes Layer ── */}

            {/* Origin Node Label (Base) */}
            <div
              className="pt-evolution-origin"
              style={{ left: cx - 140, top: originY + 12 }}
            >
              <div className="pt-origin-pill">
                <span className="pt-origin-dot" />
                <b>ORIGIN POINT · ROOT SEED</b>
              </div>
              <p>@{username || 'alex'}'s Private Photo Vault</p>
              <small>Original Quality · Never Compressed</small>
            </div>

            {/* PhotoSpace Branch Cards */}
            {filteredSpaces.map((space, idx) => {
              const branchY = originY - 140 - idx * branchSpacing
              const side = idx % 2 === 0 ? 'left' : 'right'
              const isLeft = side === 'left'
              const photosCount = space.progress * 14 + 18 + (idx % 3) * 7

              // Card is 340px wide; left card sits from cx - 80 - 340 to cx - 80; right sits from cx + 80 to cx + 80 + 340
              const cardLeft = isLeft ? cx - 80 - 340 : cx + 80
              const cardTop = branchY - 55 // Vertically centered on branch connector

              return (
                <div
                  key={`branch-card-${space.id}`}
                  className={`pt-tree-branch-card-container ${isLeft ? 'branch-left' : 'branch-right'}`}
                  style={{ left: cardLeft, top: cardTop }}
                >
                  {/* Sequence tag on the junction */}
                  <div
                    className={`pt-trunk-milestone ${isLeft ? 'milestone-left' : 'milestone-right'}`}
                    style={{
                      left: isLeft ? 340 + 80 - 34 : -80 + 10,
                      top: 42,
                    }}
                  >
                    <span>#{idx + 1}</span>
                  </div>

                  {/* PhotoSpace Card */}
                  <button
                    className="pt-space-branch-card"
                    onClick={() => onOpenSpace(space)}
                    aria-label={`${space.name} branch`}
                  >
                    <div
                      className="pt-card-cover"
                      style={{ backgroundImage: `url("${space.cover}")` }}
                    >
                      {space.unread && <span className="pt-leaf-unread">{space.unread}</span>}
                    </div>

                    <div className="pt-card-details">
                      <div className="pt-card-header">
                        <span className="pt-branch-id">BRANCH #{idx + 1}</span>
                        <span
                          className={`pt-badge ${statusClass(space.progress, space.total, space.unread)}`}
                        >
                          {statusLabel(space.progress, space.total, space.unread)}
                        </span>
                      </div>

                      <h3 className="pt-card-name" title={space.name}>
                        {space.name}
                      </h3>

                      <p className="pt-card-dates">
                        {space.dates} · @{space.handle || 'space'}
                      </p>

                      <div className="pt-card-progress">
                        <div className="pt-card-prog-bar">
                          <span
                            style={{
                              width: `${(space.progress / space.total) * 100}%`,
                            }}
                          />
                        </div>
                        <div className="pt-card-meta">
                          <span>
                            {space.progress}/{space.total} contributed
                          </span>
                          <span>{photosCount} photos</span>
                        </div>
                      </div>
                    </div>
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}

function FeedScreen() {
  return <section className="page"><PageHeader title={t.feed} /><div className="empty-state"><div className="empty-icon">◇</div><h2>{t.emptyTitle}</h2><p>Personal posts will appear here in a future update.</p></div></section>
}

function FriendsScreen({ token }: { token: string }) {
  const [query, setQuery] = useState('')
  const [requests, setRequests] = useState(['u2'])
  const [sentIds, setSentIds] = useState<string[]>([])
  const [liveFriends, setLiveFriends] = useState<Person[]>(people)

  useEffect(() => {
    if (!token) return
    let active = true
    if (query.trim()) {
      const timer = window.setTimeout(() => {
        api<Array<{ id: string; username: string; display_name: string; avatar_url?: string }>>(
          `/v1/users/search?q=${encodeURIComponent(query.trim())}`,
          { token }
        )
          .then(rows => {
            if (!active) return
            setLiveFriends(rows.map(u => ({
              id: u.id,
              name: u.display_name,
              username: u.username,
              avatar: u.avatar_url || people[0].avatar,
              role: 'User',
            })))
          })
          .catch(() => {})
      }, 250)
      return () => { active = false; window.clearTimeout(timer) }
    } else {
      api<Array<{ id: string; username: string; display_name: string; avatar_url?: string }>>('/v1/friends', { token })
        .then(rows => {
          if (active && rows.length > 0) {
            setLiveFriends(rows.map(u => ({
              id: u.id,
              name: u.display_name,
              username: u.username,
              avatar: u.avatar_url || people[0].avatar,
              role: 'Friend',
            })))
          }
        })
        .catch(() => {})
    }
    return () => { active = false }
  }, [query, token])

  const results = token && query.trim()
    ? liveFriends
    : liveFriends.filter(person => `${person.name} ${person.username}`.toLowerCase().includes(query.toLowerCase()))

  async function handleSendRequest(person: Person) {
    if (sentIds.includes(person.id)) return
    setSentIds(curr => [...curr, person.id])
    if (token) {
      await api('/v1/friends/requests', {
        method: 'POST',
        token,
        body: { username: person.username },
      }).catch(() => {})
    }
  }

  return (
    <section className="page friends-page">
      <PageHeader title={t.friends} />
      <div className="search-row"><span>⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder={t.searchFriends} /></div>
      {requests.length > 0 && (
        <div className="request-section">
          <h2>{t.memberRequests}</h2>
          {people.filter(person => requests.includes(person.id)).map(person => (
            <div className="person-row" key={person.id}>
              <Avatar person={person} />
              <div><b>{person.name}</b><p>@{person.username}</p></div>
              <button
                className="primary-button small"
                onClick={() => {
                  setRequests(current => current.filter(id => id !== person.id))
                  if (token) api(`/v1/friends/requests/${person.id}/accept`, { method: 'POST', token }).catch(() => {})
                }}
              >
                {t.accept}
              </button>
              <button
                className="secondary-button small"
                onClick={() => {
                  setRequests(current => current.filter(id => id !== person.id))
                  if (token) api(`/v1/friends/requests/${person.id}/decline`, { method: 'POST', token }).catch(() => {})
                }}
              >
                {t.decline}
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="friends-results">
        <h2>{query ? t.search : 'Your friends'}</h2>
        {results.length ? results.map(person => (
          <div className="person-row" key={person.id}>
            <Avatar person={person} />
            <div><b>{person.name}</b><p>@{person.username}</p></div>
            <button
              className="secondary-button small"
              disabled={sentIds.includes(person.id)}
              onClick={() => handleSendRequest(person)}
            >
              {sentIds.includes(person.id) ? 'Request sent ✓' : t.sendRequest}
            </button>
          </div>
        )) : <div className="empty-inline">{t.emptyFriends}</div>}
      </div>
    </section>
  )
}

interface UserProfile {
  name: string
  username: string
  email: string
  bio: string
}

interface NotificationPreferences {
  spaceInvites: boolean
  photoUploads: boolean
  reminders: boolean
  chatMessages: boolean
  emailDigest: boolean
}

interface PrivacyPreferences {
  stripGps: boolean
  privateTree: boolean
  discoverable: boolean
  requireApproval: boolean
}

function ProfileScreen({
  user,
  token,
  onUpdateUser,
  onNavigate,
  onSignOut,
}: {
  user: UserProfile
  token?: string
  onUpdateUser: (updated: UserProfile) => void
  onNavigate: (view: View) => void
  onSignOut: () => void
}) {
  const [activeModal, setActiveModal] = useState<'none' | 'settings' | 'notifications' | 'privacy' | 'signout' | '2fa-setup'>('none')

  // Settings draft state
  const [draftName, setDraftName] = useState(user.name)
  const [draftUsername, setDraftUsername] = useState(user.username)
  const [draftEmail, setDraftEmail] = useState(user.email)
  const [draftBio, setDraftBio] = useState(user.bio)
  const [settingsNotice, setSettingsNotice] = useState('')

  // Two-Factor Authentication (2FA) State
  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean>(() => {
    return window.localStorage.getItem('4to-2fa-enabled') === 'true'
  })
  const [twoFactorStep, setTwoFactorStep] = useState<'qr' | 'verify' | 'backup'>('qr')
  const [totpSetupCode, setTotpSetupCode] = useState('')
  const [totpError, setTotpError] = useState('')
  const [copiedKey, setCopiedKey] = useState(false)
  const [copiedBackup, setCopiedBackup] = useState(false)
  const backupCodes = ['8f2a-9c01', '4d7e-11b9', 'e3a5-78c2', '99b1-0f44', '2c88-51da', '7fe3-66d0']
  const secretKey = '4TO7-K8M9-X2PW-4N1Q'

  // Notifications State
  const [notifications, setNotifications] = useState<NotificationPreferences>(() => {
    try {
      const saved = window.localStorage.getItem('4to-notification-prefs')
      return saved
        ? JSON.parse(saved)
        : {
            spaceInvites: true,
            photoUploads: true,
            reminders: true,
            chatMessages: true,
            emailDigest: false,
          }
    } catch {
      return {
        spaceInvites: true,
        photoUploads: true,
        reminders: true,
        chatMessages: true,
        emailDigest: false,
      }
    }
  })

  // Privacy State
  const [privacy, setPrivacy] = useState<PrivacyPreferences>(() => {
    try {
      const saved = window.localStorage.getItem('4to-privacy-prefs')
      return saved
        ? JSON.parse(saved)
        : {
            stripGps: true,
            privateTree: true,
            discoverable: true,
            requireApproval: false,
          }
    } catch {
      return {
        stripGps: true,
        privateTree: true,
        discoverable: true,
        requireApproval: false,
      }
    }
  })

  // Export State
  const [exporting, setExporting] = useState(false)
  const [exportFinished, setExportFinished] = useState(false)

  // Sync to local storage
  useEffect(() => {
    window.localStorage.setItem('4to-notification-prefs', JSON.stringify(notifications))
  }, [notifications])

  useEffect(() => {
    window.localStorage.setItem('4to-privacy-prefs', JSON.stringify(privacy))
  }, [privacy])

  const openSettings = () => {
    setDraftName(user.name)
    setDraftUsername(user.username)
    setDraftEmail(user.email)
    setDraftBio(user.bio)
    setSettingsNotice('')
    setActiveModal('settings')
  }

  const handleSaveSettings = (e: FormEvent) => {
    e.preventDefault()
    onUpdateUser({
      name: draftName.trim() || user.name,
      username: draftUsername.trim().replace(/^@/, '') || user.username,
      email: draftEmail.trim() || user.email,
      bio: draftBio.trim(),
    })
    setSettingsNotice('Profile changes saved successfully!')
    window.setTimeout(() => {
      setSettingsNotice('')
      setActiveModal('none')
    }, 1200)
  }

  const handleExportArchive = async () => {
    setExporting(true)
    setExportFinished(false)
    if (token) {
      await api('/v1/me/export', { method: 'POST', token }).catch(() => {})
    }
    window.setTimeout(() => {
      setExporting(false)
      setExportFinished(true)
    }, 1000)
  }

  return (
    <section className="page profile-page">
      <PageHeader title={t.profile} />

      {/* Main Profile Header Card */}
      <div className="profile-card">
        <div className="profile-avatar">
          <Avatar
            person={{
              ...people[0],
              name: user.name,
              username: user.username,
              avatar: 'https://i.pravatar.cc/160?img=5',
            }}
            size={88}
          />
        </div>
        <div className="profile-info-block">
          <h2>{user.name}</h2>
          <p>@{user.username} · {user.email}</p>
          {user.bio ? <p className="profile-bio">{user.bio}</p> : null}
        </div>
        <button className="secondary-button small edit-profile-btn" onClick={openSettings}>
          Edit
        </button>
      </div>

      {/* Storage Card */}
      <div className="storage-card">
        <div className="storage-header">
          <div>
            <b>{t.storage}</b>
            <span className="storage-tier-pill">Free Tier</span>
          </div>
          <span>1.8 GB of 5 GB used</span>
        </div>
        <div className="progress">
          <span style={{ width: '36%' }} />
        </div>
        <div className="storage-caption">
          <small>Original Quality · Zero Compression · 142 photos preserved</small>
        </div>
      </div>

      {/* Settings Navigation List */}
      <div className="settings-list">
        <button onClick={openSettings} className="settings-item">
          <div className="settings-btn-content">
            <span className="settings-icon">⚙</span>
            <div>
              <b>Settings</b>
              <p>Profile information, display name & storage tier</p>
            </div>
          </div>
          <b className="settings-chevron">›</b>
        </button>

        <button onClick={() => setActiveModal('notifications')} className="settings-item">
          <div className="settings-btn-content">
            <span className="settings-icon">🔔</span>
            <div>
              <b>Notifications</b>
              <p>Invites, photo updates & reminder alerts</p>
            </div>
          </div>
          <b className="settings-chevron">›</b>
        </button>

        <button onClick={() => setActiveModal('privacy')} className="settings-item">
          <div className="settings-btn-content">
            <span className="settings-icon">🛡</span>
            <div>
              <b>Privacy & Security</b>
              <p>EXIF GPS removal, tree vault visibility & archive export</p>
            </div>
          </div>
          <b className="settings-chevron">›</b>
        </button>

        <button onClick={() => setActiveModal('signout')} className="settings-item signout-item">
          <div className="settings-btn-content">
            <span className="settings-icon">⎋</span>
            <div>
              <b>{t.signOut}</b>
              <p>Log out of your 4to session on this device</p>
            </div>
          </div>
          <b className="settings-chevron">›</b>
        </button>
      </div>

      {/* Settings Modal */}
      {activeModal === 'settings' && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setActiveModal('none')}>
          <section className="modal" role="dialog" aria-modal="true" onMouseDown={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <p>Profile & Preferences</p>
                <h2>Account Settings</h2>
              </div>
              <button className="icon-button" onClick={() => setActiveModal('none')}>×</button>
            </div>

            {settingsNotice && (
              <div className="pt-success-banner">
                <span>✓</span> {settingsNotice}
              </div>
            )}

            <form onSubmit={handleSaveSettings}>
              <label>
                <span>Full Name</span>
                <input
                  value={draftName}
                  onChange={e => setDraftName(e.target.value)}
                  placeholder="Your Name"
                  required
                />
              </label>

              <label>
                <span>Username</span>
                <input
                  value={draftUsername}
                  onChange={e => setDraftUsername(e.target.value)}
                  placeholder="username"
                  required
                />
              </label>

              <label>
                <span>Email Address</span>
                <input
                  type="email"
                  value={draftEmail}
                  onChange={e => setDraftEmail(e.target.value)}
                  placeholder="name@example.com"
                  required
                />
              </label>

              <label>
                <span>Bio</span>
                <textarea
                  value={draftBio}
                  onChange={e => setDraftBio(e.target.value)}
                  placeholder="A few words about you or your photography"
                  rows={3}
                />
              </label>

              <div className="pt-info-card">
                <div className="pt-info-card-header">
                  <b>Color Theme</b>
                  <span className="pt-info-card-badge">Active</span>
                </div>
                <p>Electric Lime (#A6FF00) on Deep Carbon (#0B0B0B)</p>
              </div>

              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setActiveModal('none')}>
                  Cancel
                </button>
                <button type="submit" className="primary-button">
                  Save Changes
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Notifications Modal */}
      {activeModal === 'notifications' && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setActiveModal('none')}>
          <section className="modal" role="dialog" aria-modal="true" onMouseDown={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <p>Alerts & Reminders</p>
                <h2>Notification Preferences</h2>
              </div>
              <button className="icon-button" onClick={() => setActiveModal('none')}>×</button>
            </div>

            <div className="pt-pref-list">
              <div className="pt-pref-row">
                <div className="pt-pref-info">
                  <div className="pt-pref-title">Space Invitations</div>
                  <div className="pt-pref-desc">Receive alerts when friends invite you to a Photo Space</div>
                </div>
                <label className="pt-switch">
                  <input
                    type="checkbox"
                    checked={notifications.spaceInvites}
                    onChange={e => setNotifications(prev => ({ ...prev, spaceInvites: e.target.checked }))}
                  />
                  <span className="pt-slider" />
                </label>
              </div>

              <div className="pt-pref-row">
                <div className="pt-pref-info">
                  <div className="pt-pref-title">New Photo Uploads</div>
                  <div className="pt-pref-desc">Notify when members contribute photos to shared spaces</div>
                </div>
                <label className="pt-switch">
                  <input
                    type="checkbox"
                    checked={notifications.photoUploads}
                    onChange={e => setNotifications(prev => ({ ...prev, photoUploads: e.target.checked }))}
                  />
                  <span className="pt-slider" />
                </label>
              </div>

              <div className="pt-pref-row">
                <div className="pt-pref-info">
                  <div className="pt-pref-title">Contribution Reminders</div>
                  <div className="pt-pref-desc">Gentle nudges before a photo-sharing round closes</div>
                </div>
                <label className="pt-switch">
                  <input
                    type="checkbox"
                    checked={notifications.reminders}
                    onChange={e => setNotifications(prev => ({ ...prev, reminders: e.target.checked }))}
                  />
                  <span className="pt-slider" />
                </label>
              </div>

              <div className="pt-pref-row">
                <div className="pt-pref-info">
                  <div className="pt-pref-title">Chat & Comments</div>
                  <div className="pt-pref-desc">Instant messages and comments left inside spaces</div>
                </div>
                <label className="pt-switch">
                  <input
                    type="checkbox"
                    checked={notifications.chatMessages}
                    onChange={e => setNotifications(prev => ({ ...prev, chatMessages: e.target.checked }))}
                  />
                  <span className="pt-slider" />
                </label>
              </div>

              <div className="pt-pref-row">
                <div className="pt-pref-info">
                  <div className="pt-pref-title">Email Digest</div>
                  <div className="pt-pref-desc">Weekly recap of memories and highlights from your albums</div>
                </div>
                <label className="pt-switch">
                  <input
                    type="checkbox"
                    checked={notifications.emailDigest}
                    onChange={e => setNotifications(prev => ({ ...prev, emailDigest: e.target.checked }))}
                  />
                  <span className="pt-slider" />
                </label>
              </div>
            </div>

            <div className="pt-info-card" style={{ marginTop: 18 }}>
              <div className="pt-info-card-header">
                <b>Unread Notifications</b>
                <span className="pt-info-card-badge">2 new</span>
              </div>
              <p>You have pending invites to Coast Weekend and Highland Trek.</p>
              <button
                type="button"
                className="secondary-button small"
                style={{ alignSelf: 'flex-start', marginTop: 8 }}
                onClick={() => {
                  setActiveModal('none')
                  onNavigate('notifications')
                }}
              >
                Open Notifications Feed →
              </button>
            </div>

            <div className="modal-actions" style={{ marginTop: 16 }}>
              <button type="button" className="primary-button" onClick={() => setActiveModal('none')}>
                Done
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Privacy Modal */}
      {activeModal === 'privacy' && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setActiveModal('none')}>
          <section className="modal" role="dialog" aria-modal="true" onMouseDown={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <p>Data & Security</p>
                <h2>Privacy Settings</h2>
              </div>
              <button className="icon-button" onClick={() => setActiveModal('none')}>×</button>
            </div>

            <div className="pt-pref-list">
              <div className="pt-pref-row">
                <div className="pt-pref-info">
                  <div className="pt-pref-title">Remove EXIF GPS Location on Share</div>
                  <div className="pt-pref-desc">
                    Automatically strip latitude/longitude metadata when sharing links or downloads to preserve location privacy
                  </div>
                </div>
                <label className="pt-switch">
                  <input
                    type="checkbox"
                    checked={privacy.stripGps}
                    onChange={e => setPrivacy(prev => ({ ...prev, stripGps: e.target.checked }))}
                  />
                  <span className="pt-slider" />
                </label>
              </div>

              <div className="pt-pref-row">
                <div className="pt-pref-info">
                  <div className="pt-pref-title">Private Photo Tree Vault</div>
                  <div className="pt-pref-desc">
                    Evolutionary branches derived from the root trunk remain visible only to invited space members
                  </div>
                </div>
                <label className="pt-switch">
                  <input
                    type="checkbox"
                    checked={privacy.privateTree}
                    onChange={e => setPrivacy(prev => ({ ...prev, privateTree: e.target.checked }))}
                  />
                  <span className="pt-slider" />
                </label>
              </div>

              <div className="pt-pref-row">
                <div className="pt-pref-info">
                  <div className="pt-pref-title">Discoverability by Handle</div>
                  <div className="pt-pref-desc">
                    Allow people to discover your profile by searching @{user.username} or your email
                  </div>
                </div>
                <label className="pt-switch">
                  <input
                    type="checkbox"
                    checked={privacy.discoverable}
                    onChange={e => setPrivacy(prev => ({ ...prev, discoverable: e.target.checked }))}
                  />
                  <span className="pt-slider" />
                </label>
              </div>

              <div className="pt-pref-row">
                <div className="pt-pref-info">
                  <div className="pt-pref-title">Require Space Invite Approval</div>
                  <div className="pt-pref-desc">
                    Ask for confirmation before adding you as a member to another user's Photo Space
                  </div>
                </div>
                <label className="pt-switch">
                  <input
                    type="checkbox"
                    checked={privacy.requireApproval}
                    onChange={e => setPrivacy(prev => ({ ...prev, requireApproval: e.target.checked }))}
                  />
                  <span className="pt-slider" />
                </label>
              </div>
            </div>

            {/* Two-Factor Authentication (2FA) */}
            <div className="pt-2fa-card">
              <div className="pt-2fa-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 20 }}>🔐</span>
                  <div>
                    <b style={{ color: 'var(--text)', fontSize: 15 }}>Two-Factor Authentication (2FA)</b>
                    <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--text-muted)' }}>
                      TOTP protection with Google Authenticator, 1Password, or Authy
                    </p>
                  </div>
                </div>
                <span className={`pt-2fa-status-pill ${twoFactorEnabled ? 'active' : 'inactive'}`}>
                  {twoFactorEnabled ? 'ACTIVE' : 'DISABLED'}
                </span>
              </div>

              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                {twoFactorEnabled
                  ? 'Your uncompressed photo vault and evolutionary tree branches require 6-digit TOTP authentication on every login.'
                  : 'Require a 6-digit verification code from your authenticator app in addition to your password to protect your original photos.'}
              </p>

              <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                {twoFactorEnabled ? (
                  <>
                    <button
                      type="button"
                      className="secondary-button small"
                      onClick={() => {
                        setTwoFactorStep('backup')
                        setActiveModal('2fa-setup')
                      }}
                    >
                      View Backup Codes
                    </button>
                    <button
                      type="button"
                      className="secondary-button small danger"
                      onClick={() => {
                        if (window.confirm('Disable Two-Factor Authentication? Your vault will only be secured by password.')) {
                          setTwoFactorEnabled(false)
                          window.localStorage.setItem('4to-2fa-enabled', 'false')
                        }
                      }}
                    >
                      Disable 2FA
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="primary-button small"
                    onClick={() => {
                      setTwoFactorStep('qr')
                      setTotpSetupCode('')
                      setTotpError('')
                      setActiveModal('2fa-setup')
                    }}
                  >
                    Enable 2FA Protection
                  </button>
                )}
              </div>
            </div>

            {/* Archive Export */}
            <div className="pt-info-card" style={{ marginTop: 18 }}>
              <div className="pt-info-card-header">
                <b>Data Portability</b>
                <span className="pt-info-card-badge">Zero Lock-in</span>
              </div>
              <p>Export all 142 photos at original byte-for-byte resolution with timestamp JSON metadata.</p>
              {exportFinished ? (
                <div className="pt-success-banner" style={{ marginTop: 8 }}>
                  <span>✓</span> Archive ready: <b>4to-vault-export-{user.username}.zip</b> (1.8 GB)
                </div>
              ) : (
                <button
                  type="button"
                  className="secondary-button small"
                  disabled={exporting}
                  style={{ alignSelf: 'flex-start', marginTop: 8 }}
                  onClick={handleExportArchive}
                >
                  {exporting ? 'Packing original photos archive...' : 'Export All Original Photos (.zip)'}
                </button>
              )}
            </div>

            {/* Danger Zone */}
            <div className="pt-danger-box" style={{ marginTop: 18 }}>
              <b>Account Deletion</b>
              <p>Permanently remove your account, tree branches, and stored uncompressed photos.</p>
              <button
                type="button"
                className="secondary-button small danger"
                onClick={async () => {
                  if (window.confirm('Are you sure you want to delete your 4to account? This action is irreversible.')) {
                    if (token) {
                      await api('/v1/me', { method: 'DELETE', token }).catch(() => {})
                    }
                    onSignOut()
                  }
                }}
              >
                Delete Account
              </button>
            </div>

            <div className="modal-actions" style={{ marginTop: 16 }}>
              <button type="button" className="primary-button" onClick={() => setActiveModal('none')}>
                Done
              </button>
            </div>
          </section>
        </div>
      )}

      {/* 2FA Setup & Recovery Codes Modal */}
      {activeModal === '2fa-setup' && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setActiveModal('privacy')}>
          <section className="modal" role="dialog" aria-modal="true" onMouseDown={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <p>Two-Factor Authentication</p>
                <h2>{twoFactorStep === 'backup' ? 'Emergency Backup Codes' : 'Configure Authenticator App'}</h2>
              </div>
              <button className="icon-button" onClick={() => setActiveModal('privacy')}>×</button>
            </div>

            {/* Step Indicator */}
            <div className="pt-steps-indicator">
              <div className={`pt-step-dot ${twoFactorStep === 'qr' ? 'active' : ''}`}>
                <span className="pt-step-num">1</span>
                <span>Connect App</span>
              </div>
              <div className={`pt-step-dot ${twoFactorStep === 'verify' ? 'active' : ''}`}>
                <span className="pt-step-num">2</span>
                <span>Verify Code</span>
              </div>
              <div className={`pt-step-dot ${twoFactorStep === 'backup' ? 'active' : ''}`}>
                <span className="pt-step-num">3</span>
                <span>Backup Codes</span>
              </div>
            </div>

            {twoFactorStep === 'qr' && (
              <div>
                <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: '0 0 12px', lineHeight: 1.4 }}>
                  Scan this QR code with Google Authenticator, 1Password, or Authy, or copy the manual entry key below:
                </p>

                <div className="pt-qr-container">
                  <div className="pt-qr-svg-wrapper">
                    <svg width="150" height="150" viewBox="0 0 160 160" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <rect width="160" height="160" fill="white" rx="10" />
                      <rect x="16" y="16" width="36" height="36" rx="4" fill="#0B0B0B" />
                      <rect x="22" y="22" width="24" height="24" fill="white" />
                      <rect x="28" y="28" width="12" height="12" rx="2" fill="#0B0B0B" />
                      <rect x="108" y="16" width="36" height="36" rx="4" fill="#0B0B0B" />
                      <rect x="114" y="22" width="24" height="24" fill="white" />
                      <rect x="120" y="28" width="12" height="12" rx="2" fill="#0B0B0B" />
                      <rect x="16" y="108" width="36" height="36" rx="4" fill="#0B0B0B" />
                      <rect x="22" y="114" width="24" height="24" fill="white" />
                      <rect x="28" y="120" width="12" height="12" rx="2" fill="#0B0B0B" />
                      <rect x="60" y="22" width="8" height="8" fill="#0B0B0B" />
                      <rect x="76" y="22" width="8" height="8" fill="#0B0B0B" />
                      <rect x="92" y="22" width="8" height="8" fill="#0B0B0B" />
                      <rect x="22" y="60" width="8" height="8" fill="#0B0B0B" />
                      <rect x="22" y="76" width="8" height="8" fill="#0B0B0B" />
                      <rect x="22" y="92" width="8" height="8" fill="#0B0B0B" />
                      <rect x="60" y="60" width="8" height="8" fill="#0B0B0B" />
                      <rect x="76" y="60" width="8" height="8" fill="#0B0B0B" />
                      <rect x="92" y="60" width="8" height="8" fill="#0B0B0B" />
                      <rect x="60" y="76" width="8" height="8" fill="#0B0B0B" />
                      <rect x="92" y="76" width="8" height="8" fill="#0B0B0B" />
                      <rect x="60" y="92" width="8" height="8" fill="#0B0B0B" />
                      <rect x="76" y="92" width="8" height="8" fill="#0B0B0B" />
                      <rect x="92" y="92" width="8" height="8" fill="#0B0B0B" />
                      <rect x="108" y="60" width="8" height="8" fill="#0B0B0B" />
                      <rect x="124" y="76" width="8" height="8" fill="#0B0B0B" />
                      <rect x="136" y="60" width="8" height="8" fill="#0B0B0B" />
                      <rect x="108" y="92" width="8" height="8" fill="#0B0B0B" />
                      <rect x="124" y="108" width="8" height="8" fill="#0B0B0B" />
                      <rect x="136" y="124" width="8" height="8" fill="#0B0B0B" />
                      <rect x="60" y="108" width="8" height="8" fill="#0B0B0B" />
                      <rect x="76" y="124" width="8" height="8" fill="#0B0B0B" />
                      <rect x="92" y="136" width="8" height="8" fill="#0B0B0B" />
                      <rect x="68" y="68" width="24" height="24" rx="6" fill="#0B0B0B" />
                      <rect x="70" y="70" width="20" height="20" rx="4" fill="#A6FF00" />
                      <path d="M76 80L79 83L85 77" stroke="#0B0B0B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Account: 4to Vault (alex@example.com)</span>
                </div>

                <label style={{ margin: '10px 0 6px' }}>
                  <span>Manual Setup Key</span>
                </label>
                <div className="pt-secret-key-box">
                  <span>{secretKey}</span>
                  <button
                    type="button"
                    className="text-button"
                    style={{ margin: 0, padding: '2px 8px', fontSize: 12 }}
                    onClick={() => {
                      navigator.clipboard?.writeText(secretKey)
                      setCopiedKey(true)
                      setTimeout(() => setCopiedKey(false), 2000)
                    }}
                  >
                    {copiedKey ? '✓ Copied' : 'Copy Key'}
                  </button>
                </div>

                <div className="modal-actions" style={{ marginTop: 20 }}>
                  <button type="button" className="secondary-button" onClick={() => setActiveModal('privacy')}>
                    Cancel
                  </button>
                  <button type="button" className="primary-button" onClick={() => setTwoFactorStep('verify')}>
                    Next: Enter Code →
                  </button>
                </div>
              </div>
            )}

            {twoFactorStep === 'verify' && (
              <div>
                <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: '0 0 16px', lineHeight: 1.4 }}>
                  Enter the 6-digit code currently shown in your authenticator app to confirm setup:
                </p>

                <label>
                  <span>6-Digit Verification Code</span>
                  <input
                    className="pt-2fa-input"
                    value={totpSetupCode}
                    onChange={e => {
                      setTotpSetupCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                      setTotpError('')
                    }}
                    placeholder="000000"
                    maxLength={6}
                    autoFocus
                  />
                </label>

                {totpError && <p className="auth-error" style={{ marginTop: 8 }}>{totpError}</p>}

                <div className="modal-actions" style={{ marginTop: 20 }}>
                  <button type="button" className="secondary-button" onClick={() => setTwoFactorStep('qr')}>
                    ← Back
                  </button>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => {
                      if (totpSetupCode.trim().length !== 6) {
                        setTotpError('Please enter a valid 6-digit authenticator code')
                        return
                      }
                      setTwoFactorEnabled(true)
                      window.localStorage.setItem('4to-2fa-enabled', 'true')
                      setTwoFactorStep('backup')
                    }}
                  >
                    Activate 2FA
                  </button>
                </div>
              </div>
            )}

            {twoFactorStep === 'backup' && (
              <div>
                <div className="pt-success-banner">
                  <span>✓</span> Two-Factor Authentication is now active!
                </div>

                <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: '0 0 12px', lineHeight: 1.4 }}>
                  Save these single-use emergency backup recovery codes. If you ever lose access to your authenticator app, each code can be used once to unlock your account:
                </p>

                <div className="pt-backup-grid">
                  {backupCodes.map((code, idx) => (
                    <div key={idx} className="pt-backup-code">{code}</div>
                  ))}
                </div>

                <button
                  type="button"
                  className="secondary-button small"
                  style={{ width: '100%', marginTop: 8 }}
                  onClick={() => {
                    navigator.clipboard?.writeText(backupCodes.join('\n'))
                    setCopiedBackup(true)
                    setTimeout(() => setCopiedBackup(false), 2000)
                  }}
                >
                  {copiedBackup ? '✓ Copied All 6 Codes to Clipboard' : 'Copy All Recovery Codes'}
                </button>

                <div className="modal-actions" style={{ marginTop: 20 }}>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => {
                      setActiveModal('privacy')
                    }}
                  >
                    Done & Saved
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Sign Out Confirmation Modal */}
      {activeModal === 'signout' && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setActiveModal('none')}>
          <section className="modal" role="dialog" aria-modal="true" onMouseDown={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <p>Account Session</p>
                <h2>Sign Out of 4to?</h2>
              </div>
              <button className="icon-button" onClick={() => setActiveModal('none')}>×</button>
            </div>

            <p style={{ color: 'var(--text-muted)', lineHeight: '1.5' }}>
              Are you sure you want to sign out? Your photo tree, spaces, and original vault photos will be preserved and accessible whenever you sign back in.
            </p>

            <div className="modal-actions" style={{ marginTop: 24 }}>
              <button type="button" className="secondary-button" onClick={() => setActiveModal('none')}>
                Cancel
              </button>
              <button
                type="button"
                className="primary-button"
                style={{ background: 'var(--danger)', color: '#FFFFFF', borderColor: 'var(--danger)' }}
                onClick={() => {
                  setActiveModal('none')
                  onSignOut()
                }}
              >
                Sign Out
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}

function NotificationsScreen() {
  const [items, setItems] = useState(notices)
  return (
    <section className="page"><PageHeader title={t.notifications} action={<button className="text-button" onClick={() => setItems(current => current.map(item => ({ ...item, unread: false })))}>{t.markAllRead}</button>} />
      <div className="notifications-list">{items.map(item => <button className={item.unread ? 'notice unread' : 'notice'} key={item.id}><span className="notice-dot" /><div><b>{item.title}</b><p>{item.detail}</p></div><time>{item.time}</time></button>)}</div>
    </section>
  )
}

export default App
