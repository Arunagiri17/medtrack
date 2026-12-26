data "aws_caller_identity" "current" {}

locals {
  api_domain = "api.${var.site_domain}"
  environments = {
    staging    = { web_origin = "http://localhost:3100" }
    production = { web_origin = "https://${var.site_domain}" }
  }
}

# Shared by CloudFront and the API so the raw Lambda URL can't be used directly.
resource "random_password" "origin" {
  for_each = local.environments
  length   = 40
  special  = false
}

# First upload only. The pipeline replaces this code on the first deployment.
data "archive_file" "placeholder" {
  type        = "zip"
  output_path = "${path.module}/build/placeholder.zip"
  source {
    filename = "app/lambda_handler.py"
    content  = "def handler(event, context):\n    return {'statusCode': 503, 'body': 'Not deployed yet'}\n"
  }
}

resource "aws_iam_role" "lambda" {
  for_each = local.environments
  name     = "medtrack-${each.key}-lambda"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy" "lambda" {
  for_each = local.environments
  name     = "runtime"
  role     = aws_iam_role.lambda[each.key].id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["logs:CreateLogStream", "logs:PutLogEvents"]
        Resource = "${aws_cloudwatch_log_group.api[each.key].arn}:*"
      },
      {
        Effect   = "Allow"
        Action   = "ssm:GetParameters"
        Resource = "arn:aws:ssm:${var.region}:${data.aws_caller_identity.current.account_id}:parameter/medtrack/${each.key}/*"
      },
    ]
  })
}

resource "aws_cloudwatch_log_group" "api" {
  for_each          = local.environments
  name              = "/aws/lambda/medtrack-${each.key}"
  retention_in_days = 14
}

resource "aws_lambda_function" "api" {
  for_each                       = local.environments
  function_name                  = "medtrack-${each.key}"
  role                           = aws_iam_role.lambda[each.key].arn
  runtime                        = "python3.14"
  handler                        = "app.lambda_handler.handler"
  architectures                  = ["x86_64"]
  memory_size                    = 512
  timeout                        = 29
  reserved_concurrent_executions = var.max_concurrency
  filename                       = data.archive_file.placeholder.output_path
  publish                        = true

  environment {
    variables = {
      SSM_PREFIX    = "/medtrack/${each.key}"
      WEB_ORIGIN    = each.value.web_origin
      ORIGIN_SECRET = random_password.origin[each.key].result
      DEMO_MODE     = "true"
    }
  }

  # Code is released by GitHub Actions, not Terraform.
  lifecycle { ignore_changes = [filename, source_code_hash] }
  depends_on = [aws_iam_role_policy.lambda]
}

resource "aws_lambda_alias" "live" {
  for_each         = local.environments
  name             = "live"
  function_name    = aws_lambda_function.api[each.key].function_name
  function_version = aws_lambda_function.api[each.key].version
  lifecycle { ignore_changes = [function_version] }
}

resource "aws_lambda_function_url" "live" {
  for_each           = local.environments
  function_name      = aws_lambda_function.api[each.key].function_name
  qualifier          = aws_lambda_alias.live[each.key].name
  authorization_type = "NONE" # The API checks X-Origin-Verify instead.
}

resource "aws_lambda_permission" "url" {
  for_each               = local.environments
  statement_id           = "PublicUrl"
  action                 = "lambda:InvokeFunctionUrl"
  function_name          = aws_lambda_function.api[each.key].function_name
  qualifier              = aws_lambda_alias.live[each.key].name
  principal              = "*"
  function_url_auth_type = "NONE"
}

# Function URLs need this second permission. The condition blocks direct Invoke calls.
resource "aws_lambda_permission" "url_invoke" {
  for_each                 = local.environments
  statement_id             = "PublicUrlInvoke"
  action                   = "lambda:InvokeFunction"
  function_name            = aws_lambda_function.api[each.key].function_name
  qualifier                = aws_lambda_alias.live[each.key].name
  principal                = "*"
  invoked_via_function_url = true
}

# Reset the public demo every night at 02:30 India time.
resource "aws_iam_role" "scheduler" {
  name = "medtrack-scheduler"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "scheduler.amazonaws.com" }
      Condition = { StringEquals = { "aws:SourceAccount" = data.aws_caller_identity.current.account_id } }
    }]
  })
}

resource "aws_iam_role_policy" "scheduler" {
  name = "invoke"
  role = aws_iam_role.scheduler.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "lambda:InvokeFunction"
      Resource = aws_lambda_alias.live["production"].arn
    }]
  })
}

resource "aws_scheduler_schedule" "reset_demo" {
  name                         = "medtrack-reset-demo"
  schedule_expression          = "cron(30 2 * * ? *)"
  schedule_expression_timezone = "Asia/Kolkata"
  flexible_time_window { mode = "OFF" }
  target {
    arn      = aws_lambda_alias.live["production"].arn
    role_arn = aws_iam_role.scheduler.arn
    input    = jsonencode({ job = "reset_demo" })
  }
}

resource "aws_budgets_budget" "spend" {
  name         = "medtrack-spend"
  budget_type  = "COST"
  limit_amount = "1"
  limit_unit   = "USD"
  time_unit    = "MONTHLY"
  dynamic "notification" {
    for_each = ["ACTUAL", "FORECASTED"]
    content {
      comparison_operator        = "GREATER_THAN"
      threshold                  = notification.value == "ACTUAL" ? 50 : 100
      threshold_type             = "PERCENTAGE"
      notification_type          = notification.value
      subscriber_email_addresses = [var.alert_email]
    }
  }
}
