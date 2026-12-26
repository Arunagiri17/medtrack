# First deployment

Do these steps once. Afterwards, GitHub Actions deploys everything from `main`:

| Workflow | Runs when | What it does |
|---|---|---|
| **Infrastructure** | files in `infra/` change | Plans the change, waits for your approval, then updates AWS |
| **Deploy** | the app changes | Tests, releases to staging, waits for your approval, then releases to production |

Run the commands in Git Bash, from the `medtrack` folder.

## 1. Accounts

- **AWS**: turn on MFA for the root user, then create an admin user and run `aws configure` or `aws login`.
- **Neon**: create a project in the region nearest Mumbai (`ap-south-1`). Add a branch called
  `staging`. For each branch, copy two connection strings: **pooled** for the API and **direct** for migrations.

## 2. GitHub repository

Create a **public** repository named `medtrack` with no files in it. Don't push yet: the first push
starts the Infrastructure workflow, which needs steps 3 to 6.

## 3. Find your OIDC subject

Repositories created after 15 July 2026 include numeric IDs in the identity GitHub sends to AWS. Get the repository ID:

```bash
curl -s https://api.github.com/repos/Arunagiri17/medtrack | grep -m1 '"id"'
```

Copy `infra/terraform.tfvars.example` to `infra/terraform.tfvars` and set:

```hcl
github_subject_prefix = "repo:Arunagiri17@107749806/medtrack@REPO_ID"
alert_email           = "your email"
```

Git ignores this file.

## 4. Secrets in AWS

Run this for `staging`, then again for `production`, with each branch's **pooled** connection string:

```bash
export MSYS_NO_PATHCONV=1   # Stops Git Bash changing names that start with /
ENV=staging
read -rsp "Pooled connection string: " DB_URL
aws ssm put-parameter --region ap-south-1 --type SecureString --name /medtrack/$ENV/database_url --value "$DB_URL"
aws ssm put-parameter --region ap-south-1 --type SecureString --name /medtrack/$ENV/jwt_secret --value "$(openssl rand -hex 32)"
```

## 5. Let GitHub Actions into AWS

This is the only Terraform you run yourself. It creates the sign-in connection and the roles that the
Infrastructure workflow uses. Pick a globally unique bucket name for the Terraform state. The bucket is
the one part that isn't always free, but expect well under a cent a month.

```bash
BUCKET=medtrack-tfstate-CHANGE-ME
aws s3api create-bucket --bucket $BUCKET --region ap-south-1 --create-bucket-configuration LocationConstraint=ap-south-1
aws s3api put-bucket-versioning --bucket $BUCKET --versioning-configuration Status=Enabled
cd infra/bootstrap
terraform init -backend-config="bucket=$BUCKET"
terraform apply -var-file=../terraform.tfvars -var="state_bucket=$BUCKET"
cd ../..
```

A warning that `alert_email` is undeclared is expected. Note the `aws_account_id` it prints.

## 6. GitHub settings

**Settings > Environments**: create `infra`, `staging` and `production` **before you push**. GitHub
creates a missing environment by itself, without any approval step.

- In all three, allow deployments from `main` only.
- In `infra` and `production`, add yourself as a required reviewer.

**Settings > Secrets and variables > Actions**, for the whole repository:

| Type | Name | Value |
|---|---|---|
| Variable | `TF_STATE_BUCKET` | your bucket name from step 5 |
| Variable | `AWS_ACCOUNT_ID` | `aws_account_id` from step 5 |
| Variable | `OIDC_SUBJECT_PREFIX` | `github_subject_prefix` from step 3 |
| Secret | `ALERT_EMAIL` | your email |

**Settings > Pages**: set the source to **GitHub Actions**.

## 7. Create the AWS resources

```bash
git init -b main
git add .
git status      # Check that .env and terraform.tfvars are not listed
git commit -m "Add MedTrack"
git remote add origin https://github.com/Arunagiri17/medtrack.git
git push -u origin main
```

1. In the **Actions** tab, open the **Infrastructure** run. Read the plan, then approve **Apply**.
2. After a minute or so, the **Apply the approved plan** step prints "Add this CNAME in Hostinger". Open
   **Domains > arunagiri.dev > DNS** and add it. The name is already in the short form Hostinger expects.
3. The run continues once AWS sees the record. It waits up to an hour.

When it finishes, its summary shows the values for the next step. Add two more CNAMEs:

| Name | Points to |
|---|---|
| `api.medtrack` | `api_cname_target` from the summary |
| `medtrack` | `arunagiri17.github.io` |

Don't change the existing records. They serve your portfolio. Then set the custom domain in
**Settings > Pages** to `medtrack.arunagiri.dev`.

## 8. Release the app

Add these to the `staging` and `production` environments:

| Type | Name | staging | production |
|---|---|---|---|
| Secret | `DATABASE_URL` | staging **direct** string | production **direct** string |
| Secret | `ORIGIN_SECRET` | see the command below | not needed |
| Variable | `AWS_ROLE_ARN` | from `deploy_role_arns` | from `deploy_role_arns` |
| Variable | `FUNCTION_NAME` | `medtrack-staging` | `medtrack-production` |
| Variable | `API_URL` | `staging_url`, without the final `/` | `https://api.medtrack.arunagiri.dev` |
| Variable | `LOAD_DEMO` | `true` | `true` |

The summary hides your account ID as `***` in `deploy_role_arns`. Use the number from step 5 there. The
workflow never prints the origin secret, so read it yourself:

```bash
aws lambda get-function-configuration --region ap-south-1 --function-name medtrack-staging --query Environment.Variables.ORIGIN_SECRET --output text
```

Add the repository variable `DEPLOY_ENABLED` with the value `true`. Then open **Actions > Deploy > Run
workflow**, and approve the production step when it asks.

Afterwards, turn on **Enforce HTTPS** in **Settings > Pages** when it becomes available, and protect
`main` so changes need a pull request with passing checks.

**SonarQube Cloud (optional)**: import the repository, turn off automatic analysis, then add the
repository secret `SONAR_TOKEN` and variables `SONAR_ORGANIZATION` and `SONAR_PROJECT_KEY`.

## Changing the infrastructure later

- Change `infra/` in a pull request. The **Plan** job shows what would change in AWS. Merge it, then approve **Apply**.
- If **Apply** fails, choose **Re-run all jobs**, not only the failed one. A plan can be used once.
- Changes to the Lambda settings reach visitors with the next release, so run **Deploy** afterwards.
- If a change needs both `infra/` and the app, merge the `infra/` part first.
- Changes in `infra/bootstrap` are applied by hand, as in step 5. This keeps GitHub from widening its own access.

## Keeping it free

- Terraform sets a $1 monthly budget. It sends an email but **doesn't stop spending**.
- New AWS accounts start on a limited-time plan. Move to the paid plan before it ends, or AWS closes
  the account. The always-free allowances still apply.
- To remove everything in AWS, run these by hand, then delete the state bucket and the four SSM parameters:

```bash
cd infra
terraform init -backend-config="bucket=$BUCKET"
terraform destroy
cd bootstrap
terraform destroy -var-file=../terraform.tfvars -var="state_bucket=$BUCKET"
```
