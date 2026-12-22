import { Suspense } from "react";

type Hello = { msg: string };

const backendUrl = "http://localhost:3000";

async function Greeting() {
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
