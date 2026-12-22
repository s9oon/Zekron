type Hello = { msg: string };

export default async function Home() {
  const res = await fetch("http://localhost:4000/");
  const data: Hello = await res.json();
  return <main><h1>{data.msg}</h1></main>;
}
