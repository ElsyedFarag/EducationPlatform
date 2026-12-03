using EducationPlatform.Application.Academic;
using EducationPlatform.Application.Assignments;
using EducationPlatform.Application.Auth;
using EducationPlatform.Application.Courses;
using EducationPlatform.Application.Groups;
using EducationPlatform.Application.LiveClasses;
using EducationPlatform.Application.Payments;
using EducationPlatform.Application.Reports;
using EducationPlatform.Infrastructure.Reports;
using EducationPlatform.Application.People;
using EducationPlatform.Application.Portal;
using EducationPlatform.Application.Storage;
using EducationPlatform.Application.Email;
using EducationPlatform.Application.Security;
using EducationPlatform.Infrastructure.Security;
using EducationPlatform.Application.PublicSite;
using EducationPlatform.Application.Settings;
using EducationPlatform.Infrastructure.PublicSite;
using EducationPlatform.Infrastructure.Settings;
using EducationPlatform.Application.Notifications;
using EducationPlatform.Application.Profile;
using EducationPlatform.Application.Honor;
using EducationPlatform.Application.Reviews;
using EducationPlatform.Infrastructure.Email;
using EducationPlatform.Application.Quizzes;
using EducationPlatform.Application.Registrations;
using EducationPlatform.Infrastructure.Academic;
using EducationPlatform.Infrastructure.Assignments;
using EducationPlatform.Infrastructure.Auth;
using EducationPlatform.Infrastructure.Courses;
using EducationPlatform.Infrastructure.Groups;
using EducationPlatform.Infrastructure.LiveClasses;
using EducationPlatform.Infrastructure.Identity;
using EducationPlatform.Infrastructure.Payments;
using EducationPlatform.Infrastructure.People;
using EducationPlatform.Infrastructure.Portal;
using EducationPlatform.Infrastructure.Storage;
using EducationPlatform.Infrastructure.Persistence;
using EducationPlatform.Infrastructure.Notifications;
using EducationPlatform.Infrastructure.Profile;
using EducationPlatform.Infrastructure.Honor;
using EducationPlatform.Infrastructure.Reviews;
using EducationPlatform.Infrastructure.Push;
using EducationPlatform.Infrastructure.Quizzes;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using EducationPlatform.Application.Realtime;
using EducationPlatform.Infrastructure.Realtime;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace EducationPlatform.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services, IConfiguration config)
    {
        // Pushes "this data changed" hints to connected browsers after every successful save (see API/Realtime).
        services.TryAddSingleton<IRealtimeNotifier, NullRealtimeNotifier>();
        services.AddSingleton<RealtimeSaveChangesInterceptor>();
        services.AddDbContext<AppDbContext>((sp, o) =>
            o.UseSqlServer(config.GetConnectionString("Default"))
             .AddInterceptors(sp.GetRequiredService<RealtimeSaveChangesInterceptor>()));

        services.AddIdentityCore<ApplicationUser>(o =>
            {
                o.User.RequireUniqueEmail = true;
                o.Password.RequiredLength = 8;
                o.Lockout.MaxFailedAccessAttempts = 5;
                o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(10);
                o.Tokens.EmailConfirmationTokenProvider = "EmailConfirmation";
            })
            .AddRoles<ApplicationRole>()
            .AddEntityFrameworkStores<AppDbContext>()
            .AddDefaultTokenProviders()
            .AddTokenProvider<EmailConfirmationTokenProvider>("EmailConfirmation");

        services.Configure<DataProtectionTokenProviderOptions>(o => o.TokenLifespan = TimeSpan.FromHours(1));

        services.Configure<EmailConfirmationTokenProviderOptions>(_ => { });
        services.Configure<CaptchaSettings>(config.GetSection("Captcha"));
        services.AddHttpClient<ICaptchaVerifier, TurnstileVerifier>(c => c.Timeout = TimeSpan.FromSeconds(8));
        services.Configure<EmailSettings>(config.GetSection("Email"));
        services.Configure<AppSettings>(config.GetSection("App"));
        if (string.IsNullOrWhiteSpace(config["Email:Host"])) services.AddSingleton<IEmailSender, LoggingEmailSender>();
        else services.AddSingleton<IEmailSender, SmtpEmailSender>();

        services.Configure<JwtSettings>(config.GetSection("Jwt"));
        services.AddSingleton<TokenService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IRegistrationService, RegistrationService>();
        services.AddScoped<IAcademicService, AcademicService>();
        services.AddScoped<IStudentService, StudentService>();
        services.AddScoped<IParentService, ParentService>();
        services.AddScoped<IGroupService, GroupService>();
        services.AddSingleton<IFileStorage, LocalFileStorage>();
        services.AddScoped<ICourseService, CourseService>();
        services.AddScoped<ILessonService, LessonService>();
        services.AddScoped<IStudentPortalService, StudentPortalService>();
        services.AddSingleton(TimeProvider.System);
        services.AddScoped<ILiveClassService, LiveClassService>();
        services.AddScoped<IStudentClassService, StudentClassService>();
        services.AddScoped<IAssignmentService, AssignmentService>();
        services.AddScoped<IStudentAssignmentService, StudentAssignmentService>();
        services.AddScoped<IPaymentService, PaymentService>();
        services.AddScoped<IReportService, ReportService>();
        services.AddScoped<EducationPlatform.Application.Chat.IChatService, EducationPlatform.Infrastructure.Chat.ChatService>();
        services.AddScoped<IStudentPaymentService, StudentPaymentService>();
        services.AddScoped<IAccountService, AccountService>();
        services.AddScoped<ISettingsService, SettingsService>();
        services.AddScoped<IPublicSiteService, PublicSiteService>();
        services.AddScoped<NotificationService>();
        services.AddScoped<INotificationService>(sp => sp.GetRequiredService<NotificationService>());
        services.AddScoped<INotifier>(sp => sp.GetRequiredService<NotificationService>());
        services.AddScoped<IQuizService, QuizService>();
        services.AddScoped<IQuestionBankService, QuestionBankService>();
        services.AddScoped<IBroadcastService, BroadcastService>();
        services.AddScoped<IProfileService, ProfileService>();
        services.AddScoped<IHonorService, HonorService>();
        services.AddScoped<IReviewService, ReviewService>();
        services.Configure<PushSettings>(config.GetSection("Push"));
        services.AddSingleton<IPushSender, PushSender>();
        services.AddScoped<IStudentQuizService, StudentQuizService>();
        services.AddScoped<IParentPortalService, ParentPortalService>();

        return services;
    }
}
