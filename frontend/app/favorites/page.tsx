"use client";

import dynamic from "next/dynamic";
import Loading from "../loading";

export default dynamic(() => import("@/pages/Favorites"), { ssr: false, loading: Loading });
