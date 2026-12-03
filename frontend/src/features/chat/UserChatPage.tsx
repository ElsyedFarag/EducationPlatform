import { Conversation } from "./Conversation";
import { PageTitle } from "@/components/ui";
import { markMineRead, myMessages, sendMine } from "./api";

/** The student's / parent's conversation with the teacher. */
export function UserChatPage() {
  return (
    <div className="space-y-3">
      <div>
        <PageTitle>رسائل المدرس</PageTitle>
        <p className="mt-1 text-sm text-slate-500">اكتب سؤالك أو ملاحظتك وسيردّ عليك المدرس هنا.</p>
      </div>
      <div className="h-[65vh] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <Conversation queryKey={["chat", "me"]} load={myMessages} send={sendMine} markRead={markMineRead} />
      </div>
    </div>
  );
}
