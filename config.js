
// LifeDrop Supabase Configuration

const SUPABASE_URL = "https://itiaowndqjxkjmtutngx.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml0aWFvd25kcWp4a2ptdHV0bmd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2NzE0NDMsImV4cCI6MjExMzI0NzQ0M30.wvng0kYHT0KOoSBOAEVe2dtX-9j-wHnXlwtd3a_GtEs";

// Create Supabase database connection
const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);
