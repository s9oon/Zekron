import { Suspense } from "react";

type Hello = { msg: string };

const backendUrl = process.env.BACKEND_URL;

async function Greeting() {
  if (!backendUrl) return <h1>BACKEND_URL is not set</h1>;
  const res = await fetch(backendUrl);
  if (!res.ok) return <h1>Backend returned {res.status}</h1>;
  const data: Hello = await res.json();
  return <h1>{data.msg}</h1>;
}

export default function Home() {
  return (
    <main>
      <Suspense fallback={<h1>Loading...</h1>}>
        <Greeting />
      </Suspense>
    </main>
  );
}
