import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { Workspace, User, USER_ROLES } from '../models/index.js';

// Usage:
//   node scripts/seedAdmin.js "<Clinic Name>" <subdomain> "<Name>" <email> <password> [role]
// role defaults to "owner". Valid roles: owner, admin, practitioner, receptionist.
async function main() {
  const [workspaceName, subdomain, name, email, password, role = 'owner'] = process.argv.slice(2);

  if (!workspaceName || !subdomain || !name || !email || !password) {
    console.error(
      'Usage: node scripts/seedAdmin.js "<Clinic Name>" <subdomain> "<Name>" <email> <password> [role]'
    );
    process.exit(1);
  }

  if (!USER_ROLES.includes(role)) {
    console.error(`Invalid role "${role}". Must be one of: ${USER_ROLES.join(', ')}`);
    process.exit(1);
  }

  const normalizedEmail = email.trim().toLowerCase();

  await connectDB();

  let workspace = await Workspace.findOne({ subdomain: subdomain.toLowerCase() });
  if (!workspace) {
    workspace = await Workspace.create({ name: workspaceName, subdomain: subdomain.toLowerCase() });
    console.log(`Created workspace "${workspace.name}" (${workspace._id})`);
  } else {
    console.log(`Using existing workspace "${workspace.name}" (${workspace._id})`);
  }

  const existingUser = await User.findOne({ workspaceId: workspace._id, email: normalizedEmail });
  if (existingUser) {
    console.error(`A user with email ${normalizedEmail} already exists in this workspace.`);
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await User.create({
    workspaceId: workspace._id,
    name,
    email: normalizedEmail,
    passwordHash,
    role,
  });

  if (role === 'owner' && !workspace.ownerUserId) {
    workspace.ownerUserId = user._id;
    await workspace.save();
  }

  console.log(`Created user ${user.email} (${user._id}) with role "${user.role}"`);

  await disconnectDB();
  process.exit(0);
}

main().catch((err) => {
  console.error('[seedAdmin] failed:', err);
  process.exit(1);
});
