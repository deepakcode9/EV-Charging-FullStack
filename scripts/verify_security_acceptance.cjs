// Uses an isolated mock mailer. No test OTP is exposed by an HTTP endpoint.
require('node:child_process').execFileSync(process.execPath,['--test',require('node:path').resolve(__dirname,'../server/security.test.cjs')],{stdio:'inherit'});
