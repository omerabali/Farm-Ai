import { supabase } from "@/integrations/supabase/client";

interface SendEmailParams {
    to: string[];
    subject: string;
    html: string;
}

export const sendEmail = async ({ to, subject, html }: SendEmailParams) => {
    try {
        const { data, error } = await supabase.functions.invoke('send-email', {
            body: { to, subject, html },
        });

        if (error) throw error;
        return { success: true, data };
    } catch (error) {
        console.error('Error sending email:', error);
        return { success: false, error };
    }
};
