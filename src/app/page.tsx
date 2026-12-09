import { Motion } from "@/components/Motion";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Work } from "@/components/Work";
import { Services } from "@/components/Services";
import { About, Process, Proof, Faq } from "@/components/Sections";
import { BookCta } from "@/components/BookCta";
import { Footer } from "@/components/Footer";

export default function Page() {
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <Motion />
      <Header />
      <main id="main">
        <Hero />
        <Work />
        <Services />
        <About />
        <Process />
        <Proof />
        <Faq />
        <BookCta />
      </main>
      <Footer />
    </>
  );
}
