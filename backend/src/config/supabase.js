
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !supabaseSecretKey) {
    throw new Error(
        "Missing SUPABASE_URL or SUPABASE_SECRET_KEY environment variable"
    );
}

export const supabase = createClient(
    supabaseUrl,
    supabaseSecretKey,
    {
        auth: {
            autoRefreshToken: false,
            persistSession: false,
        },
    }
);

export const SUPABASE_STORAGE_BUCKET =
    process.env.SUPABASE_STORAGE_BUCKET || "searchforge-documents";
