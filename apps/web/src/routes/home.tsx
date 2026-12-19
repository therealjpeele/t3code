import { createFileRoute, redirect } from "@tanstack/react-router";

import { HomeScreen } from "../components/home/HomeScreen";

export const Route = createFileRoute("/home")({
  beforeLoad: ({ context }) => {
    const { authGateState } = context;
    if (authGateState.status !== "authenticated" && authGateState.status !== "hosted-static") {
      throw redirect({ to: "/pair", replace: true });
    }
  },
  component: HomeScreen,
});
