"use client";

import dynamic from "next/dynamic";
import Loading from "../../loading";

export default dynamic(() => import("@/pages/admin/AdminForms"), { ssr: false, loading: Loading });
