import { createClient } from '@supabase/supabase-js';

const url = 'https://eqzttxmldpyjamsojofg.supabase.co';
const anonKey = 'sb_publishable_jt9QzKsqojmewVAIV90WRg_5B5OBP6a';

export const supabase = createClient(url, anonKey);
