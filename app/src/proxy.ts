import { NextResponse, type NextRequest } from "next/server";

// A cheap first gate: pages go to /signin when there is no login cookie. It is not the boundary;
// every page and route calls requireOwner*, which checks the database.
export function proxy(req: NextRequest) {
  if (req.cookies.has("__Host-session")) return NextResponse.next();
  return NextResponse.redirect(new URL("/signin", req.url));
}

export const config = { matcher: ["/", "/settings/:path*", "/session/:path*"] };
