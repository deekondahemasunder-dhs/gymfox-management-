import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { GymFoxLogo } from "@/components/brand/gymfox-logo";
import { buttonVariants } from "@/components/ui/button";
import { BRAND } from "@/config/brand";

export default function WelcomePage() {
  return <main className="relative isolate flex min-h-svh flex-col overflow-hidden bg-secondary px-6 py-7 text-white sm:px-9">
    <Image src="/images/premium-splash.webp" alt="" fill loading="eager" sizes="100vw"
      className="object-cover object-[center_37%] sm:object-[center_42%]" />
    <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/60 to-black/90 sm:bg-gradient-to-r sm:from-[#070b12] sm:via-[#0b1220]/85 sm:to-black/25" />
    <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between">
      <GymFoxLogo variant="dark" hideSubtitle />
      <Link className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-white hover:bg-white/10" href="/login">Sign in</Link>
    </header>
    <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center py-16">
      <div className="max-w-xl text-center sm:text-left">
        <GymFoxLogo variant="dark" compact className="mb-2 [&>svg]:size-24" />
        <h1 className="text-4xl leading-[.99] font-bold tracking-[-.07em] sm:text-6xl">Welcome to GYM<span className="text-primary">FOX</span></h1>
        <p className="mt-4 text-lg font-medium text-white/90">Power Your Fitness Business</p>
        <div className="mt-8 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          <Link href="/signup" className={buttonVariants({ size: "lg" })}>Get started <ArrowRight size={17} /></Link>
          <Link href="/login" className={buttonVariants({ variant: "outline", size: "lg", className: "border-white/35 bg-black/25 text-white hover:bg-white/15" })}>Sign in</Link>
        </div>
      </div>
    </div>
    <footer className="relative mx-auto w-full max-w-6xl text-center text-xs font-medium text-white/75 sm:text-left">A product by {BRAND.parentCompany}</footer>
  </main>;
}
