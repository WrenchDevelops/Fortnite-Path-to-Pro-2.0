function Mark({ children }: { children: React.ReactNode }) {
  return <span className="login-provider-mark" aria-hidden="true">{children}</span>;
}

export function GoogleMark() {
  return (
    <Mark>
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z" />
        <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.3 35.1 26.8 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.7-6.6 7.2l6.3 5.3C37.4 38.4 44 34 44 24c0-1.3-.1-2.7-.4-3.5z" />
      </svg>
    </Mark>
  );
}

export function DiscordMark() {
  return (
    <Mark>
      <svg viewBox="0 2.2 24 19.6" fill="currentColor" aria-hidden="true">
        <path d="M20.32 4.37A19.8 19.8 0 0 0 15.53 3c-.22.39-.48.92-.66 1.34a18.3 18.3 0 0 0-5.74 0A12.2 12.2 0 0 0 8.47 3 19.7 19.7 0 0 0 3.68 4.37 20.6 20.6 0 0 0 .12 16.43a19.9 19.9 0 0 0 6.08 3.06c.49-.67.93-1.38 1.3-2.12a13 13 0 0 1-2.05-.99c.17-.13.34-.27.5-.4 3.95 1.85 8.23 1.85 12.15 0 .17.14.33.27.5.4-.65.36-1.33.7-2.05.99.37.74.81 1.45 1.3 2.12a19.8 19.8 0 0 0 6.1-3.06 20.5 20.5 0 0 0-3.56-12.06ZM8.68 13.86c-1.17 0-2.14-1.08-2.14-2.41s.95-2.41 2.14-2.41c1.2 0 2.15 1.1 2.14 2.41 0 1.33-.95 2.41-2.14 2.41Zm6.64 0c-1.17 0-2.14-1.08-2.14-2.41s.95-2.41 2.14-2.41c1.2 0 2.15 1.1 2.14 2.41 0 1.33-.94 2.41-2.14 2.41Z" />
      </svg>
    </Mark>
  );
}

export function TwitchMark() {
  return (
    <Mark>
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0 1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" />
      </svg>
    </Mark>
  );
}

export function EpicMark() {
  return (
    <Mark>
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M3 3h18v18H3V3Zm3.2 3.2v11.6h11.6v-2.3H8.8v-2.3h6.1v-2.3H8.8V8.5h9V6.2H6.2Z" />
      </svg>
    </Mark>
  );
}

export function XMark() {
  return (
    <Mark>
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    </Mark>
  );
}
