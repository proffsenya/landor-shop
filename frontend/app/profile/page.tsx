"use client";

import dynamic from "next/dynamic";
import Loading from "../loading";

export default dynamic(() => import("@/pages/Profile"), { ssr: false, loading: Loading });
