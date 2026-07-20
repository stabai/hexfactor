import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";
import { Link } from "wouter";

export default function NotFound() {
  return (
    <div className="min-h-[calc(100vh-4rem)] w-full flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md shadow-xl border-4 border-secondary/20 rounded-[2rem] bg-card">
        <CardContent className="pt-10 pb-8 flex flex-col items-center text-center space-y-6">
          <div className="h-24 w-24 rounded-full bg-secondary/10 flex items-center justify-center shadow-inner border-2 border-secondary/20">
            <AlertCircle className="h-12 w-12 text-secondary" />
          </div>
          <div className="space-y-2">
            <h1 className="text-6xl font-black text-foreground font-fredoka drop-shadow-sm">
              404
            </h1>
            <h2 className="text-2xl font-bold text-foreground font-fredoka">
              Page not found
            </h2>
            <p className="text-muted-foreground font-medium max-w-[250px] mx-auto">
              Oops! The page you're looking for doesn't exist or has been moved.
            </p>
          </div>
          <Link 
            href="/" 
            className="inline-flex h-14 items-center justify-center rounded-full bg-primary px-8 text-lg font-bold font-fredoka text-primary-foreground shadow-lg hover:shadow-xl transition-all hover:-translate-y-1 hover:bg-primary/90 mt-4"
          >
            Return to Home
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
