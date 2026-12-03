using System.Net;

namespace EducationPlatform.Infrastructure.Email;

/// Arabic RTL e-mail layout. Every dynamic value is HTML-encoded.
public static class EmailTemplates
{
    private static string E(string s) => WebUtility.HtmlEncode(s);

    private static string Layout(AppSettings app, string title, string bodyHtml, string? buttonText = null, string? buttonUrl = null)
    {
        var button = buttonText is null || buttonUrl is null ? "" :
            $"<p style=\"margin:28px 0\"><a href=\"{E(buttonUrl)}\" style=\"background:#174a3d;color:#fff;text-decoration:none;padding:12px 28px;border-radius:6px;font-weight:600;display:inline-block\">{E(buttonText)}</a></p>" +
            $"<p style=\"font-size:12px;color:#67756f;word-break:break-all\">إذا لم يعمل الزر، انسخ هذا الرابط إلى المتصفح:<br><span dir=\"ltr\">{E(buttonUrl)}</span></p>";
        return $@"<!doctype html><html lang=""ar"" dir=""rtl""><body style=""margin:0;background:#f6f8f7;font-family:Tahoma,Arial,sans-serif;color:#26302d"">
<table role=""presentation"" width=""100%"" cellpadding=""0"" cellspacing=""0""><tr><td align=""center"" style=""padding:24px 12px"">
<table role=""presentation"" width=""560"" cellpadding=""0"" cellspacing=""0"" style=""max-width:560px;background:#fff;border:1px solid #dde3e0;border-radius:8px"">
<tr><td style=""background:#123a30;padding:18px 28px;border-radius:8px 8px 0 0""><span style=""display:inline-block;width:6px;height:20px;background:#f2b705;vertical-align:middle;margin-left:10px;border-radius:2px""></span><span style=""color:#fff;font-size:20px;font-weight:700;vertical-align:middle"">{E(app.Name)}</span></td></tr>
<tr><td style=""padding:28px;line-height:1.9;font-size:15px"">
<h1 style=""font-size:20px;margin:0 0 14px;color:#123a30"">{E(title)}</h1>
{bodyHtml}{button}
</td></tr>
<tr><td style=""padding:16px 28px;border-top:1px solid #edf1ef;font-size:12px;color:#67756f"">هذه رسالة آلية من {E(app.Name)}، يرجى عدم الرد عليها.</td></tr>
</table></td></tr></table></body></html>";
    }

    public static (string Subject, string Html) PasswordReset(AppSettings app, string name, string link) =>
        ($"استعادة كلمة المرور - {app.Name}",
         Layout(app, "استعادة كلمة المرور",
            $"<p>مرحباً {E(name)}،</p><p>وصلنا طلب لإعادة تعيين كلمة مرور حسابك. الرابط صالح لمدة ساعة واحدة ويُستخدم مرة واحدة.</p><p>إذا لم تطلب ذلك فتجاهل الرسالة؛ كلمة مرورك الحالية لم تتغير.</p>",
            "تعيين كلمة مرور جديدة", link));

    public static (string Subject, string Html) ConfirmEmail(AppSettings app, string name, string link) =>
        ($"أكّد بريدك الإلكتروني - {app.Name}",
         Layout(app, "أكّد بريدك الإلكتروني",
            $"<p>مرحباً {E(name)}،</p><p>شكراً لإنشاء حسابك. اضغط الزر لتأكيد أن هذا بريدك، ثم يمكنك تسجيل الدخول. الرابط صالح لمدة 3 أيام.</p><p>إذا لم تنشئ حساباً فتجاهل الرسالة.</p>",
            "تأكيد البريد", link));

    public static (string Subject, string Html) PasswordChanged(AppSettings app, string name) =>
        ($"تم تغيير كلمة المرور - {app.Name}",
         Layout(app, "تم تغيير كلمة المرور",
            $"<p>مرحباً {E(name)}،</p><p>تم تغيير كلمة مرور حسابك وإنهاء جميع الجلسات المفتوحة.</p><p>إذا لم تكن أنت من فعل ذلك، فاستعد حسابك فوراً من خيار «نسيت كلمة المرور» وأبلغ المدرس.</p>"));

    public static (string Subject, string Html) RegistrationReceived(AppSettings app, string name) =>
        ($"استلمنا طلب تسجيلك - {app.Name}",
         Layout(app, "استلمنا طلب تسجيلك",
            $"<p>مرحباً {E(name)}،</p><p>وصل طلب التسجيل إلى المدرس وهو قيد المراجعة. سنراسلك على هذا البريد فور اتخاذ القرار.</p>"));

    public static (string Subject, string Html) AccountApproved(AppSettings app, string name, string loginUrl) =>
        ($"تم قبول حسابك - {app.Name}",
         Layout(app, "تم قبول حسابك",
            $"<p>مرحباً {E(name)}،</p><p>وافق المدرس على طلبك. يمكنك الآن تسجيل الدخول.</p>",
            "تسجيل الدخول", loginUrl));

    public static (string Subject, string Html) AccountRejected(AppSettings app, string name, string? reason) =>
        ($"بخصوص طلب تسجيلك - {app.Name}",
         Layout(app, "لم يتم قبول طلب التسجيل",
            $"<p>مرحباً {E(name)}،</p><p>نعتذر، لم يُقبل طلب تسجيلك.</p>" +
            (string.IsNullOrWhiteSpace(reason) ? "" : $"<p><strong>السبب:</strong> {E(reason)}</p>") +
            "<p>للاستفسار تواصل مع المدرس مباشرة.</p>"));
}
