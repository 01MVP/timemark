import { AuthProvider } from "@/components/auth-provider";
import { ThreadLayout } from "@/components/thread/thread-layout";

export default function ThreadRouteLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<AuthProvider>
			<ThreadLayout>{children}</ThreadLayout>
		</AuthProvider>
	);
}
