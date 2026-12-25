'use client';
import { useState } from 'react';

const BackendUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:3000';

export default function ClipPicker() {
  const [result, setResult] = useState('');

  async function loadClip() {
    const params = new URLSearchParams();
    params.set('seconds', '10');
    params.set('season', '1');     // only add when the user picked one
    params.set('episode', '3');

    const res = await fetch(`${BackendUrl}/api/clip?${params}`);
    if (!res.ok) {
      setResult(`Error ${res.status}: ${await res.text()}`);
      return;
    }
    setResult(await res.text());   // later: this becomes a video URL/stream
  }

  return (
    <div>
      <button onClick={loadClip}>Load clip</button>
      <pre>{result}</pre>
    </div>
  );
}
