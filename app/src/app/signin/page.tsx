import { Page, SignIn } from "../ui";

export default function Signin() {
  return (
    <Page title="Montessori">
      <SignIn />
      <p><a href="/setup">Add a passkey on a new device</a></p>
    </Page>
  );
}
