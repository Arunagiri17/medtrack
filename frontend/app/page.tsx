import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Hero } from "@/components/landing/Hero";
import { LiveDemo } from "@/components/landing/LiveDemo";
import { Questions } from "@/components/landing/Questions";
import { Showcase } from "@/components/landing/Showcase";

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <LiveDemo />
        <Showcase />
        <Questions />
      </main>
      <Footer />
    </>
  );
}
