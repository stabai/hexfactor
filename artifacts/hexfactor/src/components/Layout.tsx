import { Link, useLocation } from "wouter";
import Logo from "./Logo";
import { Show, useClerk, useUser } from "@clerk/react";
import { Bug, LogOut, UserCog } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const isPreview = import.meta.env.DEV;

function UserMenu() {
  const [, setLocation] = useLocation();
  const clerk = useClerk();
  const { user } = useUser();
  if (!user) return null;

  const initials =
    (user.firstName?.[0] ?? "") + (user.lastName?.[0] ?? "") ||
    user.primaryEmailAddress?.emailAddress?.[0]?.toUpperCase() ||
    "?";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="rounded-full outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        aria-label="Open user menu"
      >
        <Avatar className="h-9 w-9 border-2 border-primary/30">
          <AvatarImage src={user.imageUrl} alt={user.fullName ?? "User"} />
          <AvatarFallback className="bg-primary/10 text-primary font-bold">
            {initials}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onSelect={() => clerk.openUserProfile()}>
          <UserCog className="mr-2 h-4 w-4" />
          Manage account
        </DropdownMenuItem>
        {isPreview ? (
          <DropdownMenuItem onSelect={() => setLocation("/debug")}>
            <Bug className="mr-2 h-4 w-4" />
            Debug
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => clerk.signOut()}>
          <LogOut className="mr-2 h-4 w-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] flex flex-col">
      <header className="sticky top-0 z-50 w-full border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="w-full flex h-16 items-center px-4 md:px-8">
          <Link href="/" className="mr-6 flex items-center gap-2">
            <Logo className="h-8 w-8 text-primary" />
            <span className="hidden font-fredoka text-xl font-bold sm:inline-block text-primary">
              Hexfactor
            </span>
          </Link>

          <Show when="signed-in">
            <nav className="flex flex-1 items-center gap-6 font-fredoka text-sm font-medium">
              <Link
                href="/play"
                className="transition-colors hover:text-primary"
              >
                Play
              </Link>
              <Link
                href="/flipbooks"
                className="transition-colors hover:text-primary"
              >
                Flipbooks
              </Link>
              <Link
                href="/dashboard"
                className="transition-colors hover:text-primary"
              >
                Dashboard
              </Link>
            </nav>
            <div className="flex items-center gap-4">
              <UserMenu />
            </div>
          </Show>
        </div>
      </header>

      <main className="flex-1 min-w-0">
        {children}
      </main>
    </div>
  );
}
