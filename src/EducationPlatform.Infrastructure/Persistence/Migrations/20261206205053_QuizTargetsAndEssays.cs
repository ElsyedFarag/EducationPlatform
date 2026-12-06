using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationPlatform.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class QuizTargetsAndEssays : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_Quizzes_OneTarget",
                table: "Quizzes");

            migrationBuilder.AddColumn<Guid>(
                name: "LiveClassId",
                table: "Quizzes",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "PendingReview",
                table: "QuizAttempts",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<decimal>(
                name: "AwardedPoints",
                table: "QuizAnswers",
                type: "decimal(6,2)",
                precision: 6,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Feedback",
                table: "QuizAnswers",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TextAnswer",
                table: "QuizAnswers",
                type: "nvarchar(max)",
                maxLength: 5000,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "QuizStudents",
                columns: table => new
                {
                    QuizId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    StudentId = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_QuizStudents", x => new { x.QuizId, x.StudentId });
                    table.ForeignKey(
                        name: "FK_QuizStudents_Quizzes_QuizId",
                        column: x => x.QuizId,
                        principalTable: "Quizzes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_QuizStudents_Students_StudentId",
                        column: x => x.StudentId,
                        principalTable: "Students",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Quizzes_LiveClassId",
                table: "Quizzes",
                column: "LiveClassId");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Quizzes_OneTarget",
                table: "Quizzes",
                sql: "[GroupId] IS NULL OR [CourseId] IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_QuizStudents_StudentId",
                table: "QuizStudents",
                column: "StudentId");

            migrationBuilder.AddForeignKey(
                name: "FK_Quizzes_LiveClasses_LiveClassId",
                table: "Quizzes",
                column: "LiveClassId",
                principalTable: "LiveClasses",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Quizzes_LiveClasses_LiveClassId",
                table: "Quizzes");

            migrationBuilder.DropTable(
                name: "QuizStudents");

            migrationBuilder.DropIndex(
                name: "IX_Quizzes_LiveClassId",
                table: "Quizzes");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Quizzes_OneTarget",
                table: "Quizzes");

            migrationBuilder.DropColumn(
                name: "LiveClassId",
                table: "Quizzes");

            migrationBuilder.DropColumn(
                name: "PendingReview",
                table: "QuizAttempts");

            migrationBuilder.DropColumn(
                name: "AwardedPoints",
                table: "QuizAnswers");

            migrationBuilder.DropColumn(
                name: "Feedback",
                table: "QuizAnswers");

            migrationBuilder.DropColumn(
                name: "TextAnswer",
                table: "QuizAnswers");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Quizzes_OneTarget",
                table: "Quizzes",
                sql: "([GroupId] IS NOT NULL AND [CourseId] IS NULL) OR ([GroupId] IS NULL AND [CourseId] IS NOT NULL)");
        }
    }
}
